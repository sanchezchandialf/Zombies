---
name: cerrar-objetivo
description: Pasos para dar por terminado un objetivo de la hoja de ruta de ERA Z - comprobación final, casilla en HOJA_DE_RUTA.md, commit y subida a main (que publica en Vercel) e informe al productor. Usar cuando una pieza de trabajo está acabada o cuando hay que guardar trabajo a medias.
---

# Cerrar un objetivo (solo el orquestador; los subagentes no tocan git)

1. **Comprueba** con la skill `verificar-cambio` sobre el árbol completo, no pieza a pieza.
2. **Hoja de ruta**: marca `[x]` en `docs/HOJA_DE_RUTA.md` con una línea de resultado (cifra o prueba). Lo que quedó fuera se apunta como pendiente en su objetivo.
3. **Lección**: si algo costó más de la cuenta, añádelo en una línea a la skill o al MD correspondiente. Si sirve para otra vez, va escrito.
4. **Commit y subida**: uno por objetivo, mensaje en español (`H2 · 2.3 Impacto del disparo por familia de arma`), con las líneas de atribución de la sesión y sin nombres de modelo en el resto del texto.
   ```bash
   git add -A && git commit && git push -u origin main
   ```
   Subir a `main` publica el juego en https://era-z.vercel.app: **nunca subas a `main` algo a medias**.
5. **Informe** al productor, en español llano: qué va a notar al jugar, qué se comprobó, qué falta o no se pudo comprobar, y la siguiente decisión que le toca.

## Guardar trabajo a medias (sin publicar)
Copia de seguridad en la rama `avance`, sin mover `main` ni el árbol de trabajo:
```bash
export GIT_INDEX_FILE=$(mktemp) && git read-tree HEAD && git add -A && T=$(git write-tree) \
  && C=$(git commit-tree $T -p HEAD -m "WIP: <qué>") && git push -q -f origin $C:refs/heads/avance; rm -f $GIT_INDEX_FILE; unset GIT_INDEX_FILE
```

## Decide el productor, no tú
Qué objetivos se hacen, cambios visibles de estilo o de dificultad, gastar créditos de servicios externos, borrar contenido.
