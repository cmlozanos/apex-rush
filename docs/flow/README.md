# De la elección al podio · revisión LOCAL

Inicio y garaje, selección y presentación del GP. Capturas del paquete local 1024 × 600 en Chromium 151. No representan una tablet física.

![Inicio, garaje, selector y salida](start.webp)

- La rápida sigue siendo inmediata. La selección de disciplina es temporal y no sustituye el coche y la pintura del garaje. Al salir de Urbano o Kart se vuelve al origen (Inicio o Pruebas); en una copa se vuelve al selector o a Continuar copa. Cancelar el abandono mantiene los puntos.
- En competición hay una aproximación de cámara de 800 ms y cinco luces a intervalos de 300 ms. El reloj de simulación y la IA esperan al apagado. La estructura 3D de los circuitos cerrados y el panel usan la misma señal. Toca Omitir para saltar la presentación. Movimiento reducido la omite; libre, escuela, rápida y dunas no la exigen. La pausa conserva el estado de salida; al reanudar en carrera hay una cuenta breve salvo rápida y dunas.
- Fórmula muestra tiempos de vuelta y, al repetir un sector, diferencia frente a la vuelta anterior. Dakar muestra baliza y terreno, Kart vuelta y tiempo, Urbano nitro y rebufo. Dunas no tiene meta. El color refuerza la información sin sustituir el texto.

![Carrera y pausa](hud.webp)

El podio de la manga no es la general. Esta última se ordena por puntos debajo del resumen y permite desplazamiento vertical. Siguiente muestra la nueva previa antes de arrancar. La temporada indica las fases superadas y la actual. No hay migración de progresos ni cambios de premios.

![Resultados de Dakar y Fórmula](results.webp)

## Validación y límites

- `python3 tools/bundle.py`: `e967542aa6e56a12`. `python3 tools/pages.py` en LOCAL: `09af8be01b808c0b`, 140 entradas verificadas con `shasum -a 256 -c`; SHA-256 de la lista `d3f13acd9a35f3e1c7f09eb12c60412eefbf0e14fbc3d86c420e3fd6d10eef1d`. El manifiesto de publicación no se sustituyó.
- `node --experimental-default-type=module` con `tests/events.mjs`, `tests/progress.mjs`, `tests/geometry.mjs`: 100 fases, licencias, copas y persistencia, 24 trazados y nueve especiales, encendido y apagado de la estructura 3D. 250 816 triángulos en 100 variantes de vehículo frente a 259 024; acabado normalizado de un byte, discos y bujes simplificados, pasos de rueda, pontones y perfiles de alerón revisados. Sin GLB o HDR externo.
- Playwright sobre el paquete servido bajo `/apex-rush/` en el puerto 4197, sustituyendo URL y alcance del worker en copias temporales de las pruebas. `navigation.cjs` y `wheels.cjs` sin red en Chromium 95.0.4630.0 y 151.0.7922.34: pausa, omitir, selección temporal, ambos orígenes, movimiento reducido, ruedas y mapa. `layout.cjs` en 151: 14 tamaños, 600 × 320 a 2560 × 1600 incluyendo vertical 390 × 844. Una primera ronda sobre el checkout cambiante perdió el contexto por navegación; la ronda del paquete fijo terminó sin incidencias.
- `career.cjs` y `cups.cjs` en el paquete 151 offline con reloj acelerado **solo en el arnés** (199 ms por callback `tick`, pasos físicos originales): primera fase, previa, reapertura, taller, dos vueltas y seis sectores, clasificación, reanudación y cancelación de abandono independiente en ambas copas. No es una medición de rendimiento. `tests/updates.cjs` con servidor de versiones simulado en 151: actualización incompleta, diferida y aislamiento OK.
- Medición separada en Costa, rápida automática, 1280 × 800, WebGL 1 en Chromium 95 de escritorio, reloj real, muestreo de `tests/graphics.cjs` (últimos 60 de 90 intervalos, una pasada). Mediana/p95 en ms: Ligero 16,7/16,7; Equilibrado y adaptativo inicial 16,7/33,3; Alto y Ultra 33,3/50. No se ha resuelto el coste de Alto. Sin tablet en `adb devices`; faltan GPU y temperatura en sesiones sostenidas. No publicado en Pages.
