# Turbo, rebufo y actualización 3D

[Captura de reserva extra](turbo-reserve.png). En una estela válida el depósito gana energía neta durante el impulso. La velocidad recibe hasta 6 m/s² adicionales con aceleración, en proporción al rebufo. La carga extra no se trunca por derrapar, girar o aterrizar; esas acciones por sí solas solo recargan hasta el 100 %. No se acumulan varios rivales. El juego conserva la prioridad del freno y el requisito de Gas en manual.

## Pruebas locales · paquete 8f819043c1628cc7

Comparación con bfc34ff, Brisa GT, Costa Esmeralda, 1200 m, 50 m/s iniciales, turbo ordinario de cuatro segundos, 60 Hz, Gas mantenido y sin choque, salto ni rebufo. Pérdida acumulada en km/h desde el agotamiento:

| Tiempo | Antes | Ahora |
|---|---:|---:|
| 1 s | 6,48 | 2,08 |
| 2 s | 12,96 | 5,20 |
| 3 s | 19,44 | 9,07 |

Ambos modos dieron la misma pérdida en este escenario. La velocidad vuelve de forma progresiva al crucero; no hay un tope durante el turbo. Soltar Gas, frenar o golpear a otro vehículo son eventos distintos. La apertura de cámara se interpola por tiempo de simulación en lugar de restar de golpe los 2–8 grados de impulso. Reflejos más suaves en carrocería; filtro de bordes reforzado en Alto/Ultra sin filtrar el HUD.

- `make check-3d`: 384 victorias de impulso único, 192 de conducción combinada, 192 controles pasivos o de solo impulso perfecto inicial sin victoria. Pruebas de excedente, remanente mínimo, consumo fuera de estela, velocidad y freno. Se mantiene la validación de geometría.
- `tests/updates.cjs`, `tests/drive.cjs`, `tests/stunts.cjs`, `tests/graphics.cjs` con Playwright en Chromium 95.0.4630.0 y 151.0.7922.34 de escritorio. Cambio de paquete con fallo de un módulo, reintento válido durante carrera, recarga al volver a Inicio, nueva revisión al recuperar foco, reapertura offline y conservación de almacenamiento y caché ajena. Prueba adicional en 95 desde el código de bfc34ff con comprobación de actualización y recarga en la misma pestaña. Las pestañas antiguas no tienen el nuevo detector hasta recargar.
- Victoria de Tiburón frente a Cometa con un gesto: 44,37 s en ambos. Estela con turbo activo: 101 → 102 % en 95 y 103 → 104 % en 151. Pasaron los cuatro perfiles y adaptativa, controles, saltos y giro. Sin dispositivo Android físico. Las comparaciones no son mediciones de jugadores reales ni de coeficientes de otros juegos.
