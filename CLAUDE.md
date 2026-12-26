# ERA Z — reglas del proyecto

Shooter cenital de supervivencia por oleadas contra zombis, de 1800 a 2100, en Three.js r170 + Vite, todo en español y todo procedural (sin recursos externos salvo `public/voces/`). Juego original: no imitar ningún juego existente.

## Documentos
- Contrato entre sistemas: `docs/ARQUITECTURA.md` (obligatorio antes de tocar código).
- Diseño y arte: `docs/DISENO.md`, `docs/ARTE.md`, `docs/ESCENARIOS.md`, `docs/MATERIALES.md`.
- Hoja de ruta por objetivos: `docs/HOJA_DE_RUTA.md`. El productor elige qué objetivos se hacen en cada sesión; no abrir trabajo fuera de lo elegido.
- Reglas detalladas para subagentes: `docs/AGENTES.md`.
- Técnicas de optimización y presupuesto por cuadro: `docs/OPTIMIZACION.md`.

## Skills del proyecto (`.claude/skills/`): úsalas en vez de reinventar el método
- `verificar-cambio`: qué pruebas, fotos y regresión lanzar según lo que se tocó.
- `optimizar`: rendimiento, tirones, carga y memoria; también antes de añadir algo que se dibuje mucho.
- `encargar-agente`: plantilla de encargo, modelo y revisión (solo el orquestador).
- `cerrar-objetivo`: hoja de ruta, commit, subida e informe (solo el orquestador).
- Si una skill no aparece en tu lista, lee `.claude/skills/<nombre>/SKILL.md`. Si aprendes algo que serviría otra vez, propón añadirlo.

## Reglas para subagentes
- Edita solo los archivos que nombra tu encargo. Si el problema está en otro archivo, anótalo con `archivo:línea` en tu informe.
- No hagas commits ni toques git: el orquestador sube cada pieza terminada a `main` (Vercel publica solo).
- No instales paquetes.
- Presupuesto de tokens limitado: ve directo, no releas archivos enteros sin necesidad, máximo de fotos el que diga el encargo (por defecto 4).
- Antes de terminar: `npx vite build 2>&1 | tail -5` debe compilar.
- Informe final breve (≤ 200 palabras): archivos tocados, qué verificaste (rutas de fotos) y carencias honestas.

## Fotos de partida real
- Usa **`pruebas/foto-aislada.sh <dia> pruebas/capturas/<nombre>.png [rol] [segundos] [extra-url]`**. Trabaja sobre un build aislado, así no se recarga cuando otro agente guarda.
  - `DISPARA=1` para que el bot dispare (fogonazos, sangre, explosiones).
  - `PUERTO=41xx` distinto por agente si hay varios a la vez.
  - Reconstruye solo cuando `src/` cambió.
- Días: 1 = 1800 · 6 = 1850 · 11 = 1900 · 16 = 1950 · 21 = 2000 · 26 = 2050. Roles: soldado, medico, ingeniero, cazador, demoledor.
- Opciones de URL: `?auto=1&dia=N&rol=X&dios=1&semilla=N&calidad=alta&sinui=1`.
- Mira cada foto con la herramienta Read. Una captura a la vez: el render por software va a 1–5 fps.
- No uses `pruebas/foto-juego.sh` (se recarga con el HMR del servidor 5173).

## Pruebas
- Tests unitarios: `node pruebas/<modulo>.test.mjs` (combate, director, zombis, autocalidad…).
- Bot sin dibujar: `node pruebas/captura.mjs "<url>" /tmp/x.png --espera 15000 --eval "import('/pruebas/bot.js').then(m=>m.correr({segundos:90}))"`; maratón 1→31 con `matarCada:20, segundos:900`.
- Rendimiento: `node pruebas/rendimiento.mjs --dias 11 [--ab]` (CPU por sistema, llamadas y triángulos por pasada, memoria). Ver skill `optimizar`.
- Memoria real de la tarjeta y del navegador, saltando de era en la misma página: `node pruebas/memoria.mjs --dias 1,6,11 --url http://127.0.0.1:PUERTO [--calidad media]`.
- En un ordenador real: tecla **F8** (o `?fps=1`) muestra FPS, peores cuadros, CPU, dibujos, triángulos y gráfica.
- Regresión visual (objetivo 1.3): `node pruebas/regresion.mjs` captura 1 escena determinista por era (días 1,6,11,16,21,26; Math.random sembrado y reloj/rAF falsos, 90 pasos de 1/30 s desde que empieza la partida y la cámara ya asentada, identificadores de Three sin azar (`regresion.vite.mjs`), build aislado en puerto 4190) y la compara con `pruebas/regresion/referencia/` (captura 2 eras a la vez; ~2,5 min las 6). Al comparar dos versiones con el mismo aspecto, la diferencia media queda ≤ 0,12; por encima de 0,5, mirar la foto. La escena no tiene zombis: si tocas la horda, compara además una foto de partida real.
  - Salida: `pruebas/regresion/informe.html` (referencia | actual | diferencia + tabla verde/amarillo/rojo: % píxeles cambiados, diferencia media, luminancia, contraste, saturación, draw calls/triángulos/programas). Código de salida 1 si alguna era está en rojo, 3 si faltan referencias.
  - `--dias 1,11` solo algunas eras · `--aceptar` promueve actual → referencia (tras un cambio visual intencionado; haz antes una pasada y revisa el informe; sube también `referencia.json`) · `--perturbar "js"` ejecuta js antes de la foto final (prueba de detección) · `--puerto N`, `--construir`.
  - Úsalo tras tocar render, materiales, escenarios o iluminación; `actual/` está en .gitignore, `referencia/` y `referencia.json` se versionan.

## Herramienta Three.js (plugin parallax-threejs)
- El proxy está en `http://localhost:9222`, que reenvía a 5173. Abre ahí la página con playwright-mcp.
- El puente solo ve la pasada final de postproceso. Para la escena real usa `run_js` o `browser_evaluate` sobre `window.juego` (`juego.render.escena`, `juego.render.renderer`).
