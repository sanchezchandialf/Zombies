#!/bin/bash
# Foto de partida real sobre un build AISLADO (no se recarga cuando otro agente guarda archivos).
# Uso: pruebas/foto-aislada.sh <dia> <salida.png> [rol] [segundos] [extra-url]
# Variables opcionales:
#   PUERTO=4180     puerto del servidor aislado (usa uno distinto por agente si trabajáis a la vez)
#   DISPARA=1       el bot dispara (para ver fogonazos, sangre, explosiones); por defecto 0 = la horda se acerca
#   CONSTRUIR=1     fuerza reconstruir; si no, solo reconstruye cuando src/ cambió desde el último build
# Tarda 1–3 min con el render por software. Mira el resultado con la herramienta Read.
dia=${1:-1}; salida=${2:-pruebas/capturas/foto.png}; rol=${3:-soldado}; seg=${4:-16}; extra=${5:-}
PUERTO=${PUERTO:-4180}; DISPARA=${DISPARA:-0}; CONSTRUIR=${CONSTRUIR:-0}
cd "$(dirname "$0")/.." || exit 1
dir="/tmp/era-z-foto-$PUERTO"; sello="$dir/.sello"

if [ "$CONSTRUIR" = 1 ] || [ ! -f "$sello" ] || [ -n "$(find src public index.html -newer "$sello" -print -quit 2>/dev/null)" ]; then
  echo "[foto-aislada] construyendo build aislado en $dir…"
  pkill -f "vite preview --outDir $dir" 2>/dev/null
  rm -rf "$dir" && npx vite build --outDir "$dir" --emptyOutDir >/dev/null 2>&1 || { echo "[foto-aislada] el build falló: ejecuta npx vite build para ver el error"; exit 1; }
  cp -r pruebas "$dir/" && touch "$sello"
fi
if ! curl -s -o /dev/null "http://127.0.0.1:$PUERTO/"; then
  (nohup npx vite preview --outDir "$dir" --port "$PUERTO" --strictPort --host 127.0.0.1 >"$dir.log" 2>&1 &)
  for _ in $(seq 1 30); do curl -s -o /dev/null "http://127.0.0.1:$PUERTO/" && break; sleep 1; done
fi

pasivo=true; [ "$DISPARA" = 1 ] && pasivo=false
node pruebas/captura.mjs "http://127.0.0.1:$PUERTO/?auto=1&dia=$dia&rol=$rol&calidad=alta&dios=1&semilla=11$extra" "$salida" \
  --ancho 1280 --alto 720 --espera 15000 \
  --eval "import('/pruebas/bot.js').then(m=>m.correr({segundos:$seg, foto:true, pasivo:$pasivo})).then(r=>new Promise(ok=>{const R=juego.render.renderer, dib=R.render; R.render=()=>{}; setTimeout(()=>{juego.detener(); R.render=dib; setTimeout(()=>{juego.avanzar(1/30); R.getContext().finish(); ok({zombisVivos:r.zombisVivos, hora:+juego.render.hora.toFixed(3), errores:r.errores})},1500)},8000)}))" \
  --tras 1500
