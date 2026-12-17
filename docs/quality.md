# Rebufo, geometría y rendimiento · LOCAL

[Garaje anterior a la izquierda (a5cb621) y nuevo a la derecha](geometry-comparison.png), mismo encuadre en Chromium 95. [Rebufo en automático](rebufo.png). No se han modificado el catálogo ni la carrera clásica.

- `make check-3d` (Node 20.20.2): física de los dos modos, 192 victorias controladas y 96 negativos de balance. Rebufo: bandas, alineación, velocidad, límite del depósito, contacto, aire, ramales y rampas. Una rampa interpuesta dejaba pasar el 6 %/s, ahora el negativo y su carril libre pasan en ambas rampas.
- Las cuatro huellas determinan la altura e inclinación visual, con compresión al aterrizar. No es una suspensión independiente de cuatro cuerpos físicos. Se sustituyó el ángulo fijo de 4,76° por muestras de la pendiente local. Los cortes de la calzada comparten bordes y se reducen hasta 1 m en rampas y uniones críticas. Las marcas están integradas en la geometría. Los rivales cambian de malla con margen de histéresis y el escenario activa bloques de detalle; la silueta y la física permanecen. Pintura y cristales usan reflejos analíticos, no mapas dinámicos ni texturas descargadas.
- `tests/geometry.mjs`: 60 variantes de coche (12 × cuatro perfiles más la malla lejana), ocho pistas, atributos finitos, caras sin área nula, rayos en tres líneas cada 7 m por ambos ramales, tolerancia vertical 8 cm, comprobaciones de peralte y LOD. El muestreo no excluye toda intersección o parpadeo desde cualquier cámara.
- `tests/drive.cjs`, `tests/stunts.cjs` y `tests/graphics.cjs` con Playwright, servidor local y contexto nuevo, Chromium 95.0.4630.0 (snapshot 917397 verificado) y 151.0.7922.34. Carrera tras recarga offline, puntos, pausa, entrada manual, salto, tirabuzón, rebufo por gesto, 12 selecciones y ocho pistas, cambio de calidad tras multiplicación. Selector adicional comprobado a 600×320, 390×844, 1280×800 y 768×1024. No se probaron todas las carreras en navegador ni la migración de una instalación Android.

## Coste observado

Intervalos de requestAnimationFrame, mediana / p95 en ms a 1600×1000 CSS, últimos 60 de 90 cuadros en salida automática. El ensayo inicial con multisampling en 95 dio 33,3 / 50 ms en Equilibrado frente a 16,7 / 33,3 sin él. Se evitó el coste fijo y se aplicó suavizado direccional solo en Alto y Ultra. Las mediciones finales son muestras cortas de escritorio, no un benchmark de GPU ni una promesa de FPS sostenidos.

| Perfil | Dibujo final | Chromium 95 | Chromium 151 |
|---|---|---|---|
| Ligero | 715×447 | 16,7 / 16,7 | 8,3 / 9,2 |
| Equilibrado | 960×600 | 16,7 / 16,7 | 8,4 / 16,9 |
| Alto | 1214×758 | 33,3 / 33,3 | 25,0 / 33,5 |
| Ultra | 1517×948 | 50,0 / 66,7 | 58,3 / 75,1 |
| Adaptativa | 960×600 | 16,7 / 16,7 | 16,9 / 25,1 |

Ultra no sostuvo 30 FPS en esta muestra. ADB sin dispositivo conectado: pendientes GPU, memoria, temperatura y tacto en Galaxy Tab 4 real.
