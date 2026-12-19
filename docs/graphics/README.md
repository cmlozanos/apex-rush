# Apex Rush 3D · comparativa en movimiento

**Izquierda: base `ac545bd`. Derecha: candidato LOCAL `818716c6c0bd97d4`.** Misma resolución: Chromium 95, ventana 1280 × 800, perfil Equilibrado fijo, dibujo 960 × 600. Capturas del juego, reducidas y unidas para comparación. En automático se detuvo el reloj del juego tras los pasos indicados de 1/60 s; esta técnica iguala posiciones, no mide rendimiento.

## Costa · 220 pasos, 157 km/h
![Costa antes y después](coast.webp)

## Ciudad nocturna · 195 pasos, 161 km/h
![Noche antes y después](night.webp)

## Garaje y Dakar · vehículo 17, 190 pasos, 127 km/h
![Garaje antes y después](garage.webp)
![Dakar antes y después](raid.webp)

## Dunas · 155 pasos, 146 km/h
![Dunas antes y después](dunes.webp)

## Monoplaza · 145 pasos, 122 km/h
![Fórmula antes y después](formula.webp)

## Kart · 140 pasos, 104 km/h
![Kart antes y después](kart.webp)

## Ambientes del candidato
![Escenarios](worlds.webp)

## Qué cambió

La resolución por sí sola no añadía información a superficies casi uniformes. Ahora una textura repetible de 256 × 256 con mipmaps aporta áridos, variación y surcos; las coordenadas siguen el trazado o el terreno. El cielo, el horizonte y la luz dependen de la escena. El coche distingue barniz, cristal, metal y goma; se reforzaron siluetas, llantas y cabinas. Los reflejos y sombras de contacto son aproximaciones de bajo coste, no reflejos de los demás coches ni simulación física completa. Sin modelos externos, migración de motor ni cambios en las reglas de carrera.

## Fluidez · prueba separada con reloj real

Costa en conducción automática, Chromium 95 de escritorio a 1280 × 800. Seleccionar en Adultos cada perfil en el orden de la tabla, iniciar carrera, registrar 90 callbacks de `requestAnimationFrame`, descartar 30 y volver al inicio. Intervalos mediana / p95 en milisegundos (menos es mejor). Primera pasada base → candidato; segunda candidato → base. Sin errores WebGL en las muestras.

| Perfil | Base 1 | Candidato 1 | Base 2 | Candidato 2 |
|---|---|---|---|---|
| Ligero | 16,7 / 16,7 | 16,7 / 16,7 | 16,7 / 16,7 | 16,7 / 16,7 |
| Equilibrado | 16,7 / 16,7 | 16,7 / 16,7 | 16,7 / 16,7 | 16,7 / 33,3 |
| Alto | 16,7 / 33,3 | 33,3 / 50 | 16,7 / 33,3 | 33,3 / 33,3 |
| Ultra | 33,3 / 50 | 33,3 / 50 | 33,3 / 33,3 | 33,3 / 50 |
| Adaptativo inicial | 16,7 / 16,7 | 16,7 / 16,7 | 16,7 / 16,7 | 16,7 / 16,7 |

**Alto duplica el intervalo mediano en ambas pasadas.** Equilibrado y Ultra muestran picos en la repetición. A 1600 × 1000 con carga concurrente, Ultra llegó a 83,3 ms p95. No son tiempos GPU aislados ni pruebas térmicas. Falta medir partidas sostenidas en tablet física. Se conserva WebGL 1 y la selección adaptativa; la exploración de WebGL 2 no justifica una migración.

## Comprobaciones y límite de entrega

- `python3 tools/bundle.py`, `node tests/geometry.mjs`: revisión local, normales, superficies e índices; 24 pistas y nueve especiales. Dunas: cinco vehículos simulados.
- `tests/graphics.cjs` y `tests/updates.cjs` en Chromium 95: perfiles, modelos, rebufo, actualización fallida y diferida, caché offline y aislamiento. Corregido un identificador reservado en el shader durante las pruebas.
- `tests/wheels.cjs` y `tests/disciplines.cjs` en Chromium 95 y 151: 20 modelos, minimapa, pausa, cambios de tamaño y modos offline. Se espera a que el diseño adopte la nueva altura antes de comprobar la rotación.
- `python3 tools/pages.py`: paquete LOCAL `909fab10a32868b2`, 139 archivos comprobados con `shasum -a 256 -c`; SHA-256 del manifiesto candidato `f922cdd93ae883582637d0024865d30eb2c85958b3d6a1292eded3d3e53ae9ca`. Recarga offline y modos con la ruta de Pages simulada en ambos navegadores. **No publicado en Pages**. El manifiesto de release `tools/pages.sha256` sigue fijado a la entrega anterior; no usar este candidato para publicar sin revisión y aprobación.

[Prueba posterior: Brisa GT, costa, GLB y comparación de materiales](brisa/README.md)
