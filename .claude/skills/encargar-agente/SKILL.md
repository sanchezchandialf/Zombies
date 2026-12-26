---
name: encargar-agente
description: Plantilla y reglas para repartir trabajo a subagentes en ERA Z - qué modelo y esfuerzo usar, cómo escribir el encargo, cuántos a la vez y cómo revisar lo que devuelven. Usar antes de lanzar cualquier subagente en este proyecto.
---

# Encargar trabajo a un subagente

Solo se lanzan agentes para objetivos que el productor (el usuario) ha elegido en esta sesión. Si la tarea cabe en unas pocas ediciones, hazla tú: un agente empieza de cero y sale más caro.

## Modelo y esfuerzo
| Trabajo | Modelo |
|---|---|
| Ajustar valores, pruebas, un módulo con límites claros | Sonnet, esfuerzo medio (por defecto) |
| Render, sombreadores, cambios que cruzan varios sistemas | Opus |
| Buscar dónde está algo | Explore |

Máximo **2 a la vez**, con archivos que no se pisen y puertos distintos (`PUERTO=4181`, `4182`…).

## Plantilla del encargo
```
Objetivo: <una frase: qué tiene que notar el jugador>
Contexto: <qué se midió o se vio, con archivo:línea>
Lee primero: CLAUDE.md, .claude/skills/<las que apliquen>/SKILL.md, <2-4 archivos concretos>
Puedes editar SOLO: <lista de archivos>
No hagas: git, instalar paquetes, tocar otros archivos (anótalos con archivo:línea)
Hecho cuando: <condición medible: prueba, número o foto>
Verifica con: skill verificar-cambio, puerto 41xx, máximo N fotos
Informe: ≤200 palabras: archivos, qué verificaste (rutas), qué falta
```
Escribe la ruta de las skills: si el agente no las ve en su lista, puede leerlas como archivo.

## Al recibir el informe
1. Mira tú el `git diff` y al menos una foto. El informe cuenta lo que el agente cree, no lo que pasó.
2. Si no está bien, devuélveselo **al mismo agente** (SendMessage) con el defecto concreto; ya tiene el contexto.
3. Si se cortó por el límite de uso, reanúdalo también con SendMessage, no lo empieces de nuevo.
4. Cuando esté bien, skill `cerrar-objetivo`.
