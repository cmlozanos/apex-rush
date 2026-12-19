# Pendientes y carrocería · LOCAL 82f683d8c04d2232

Izquierda `5f2544d`, derecha candidato. Chromium 151 de escritorio, 1280 × 800, adaptativo inicial, misma cámara y Brisa sin piezas. Garaje recortado y parrilla en manual sin gas; no son imágenes de una tablet.

![Carrocería](brisa.jpg)
![Costa](coast.jpg)

El rediseño de geometría se centra en Brisa GT. Se revisaron materiales compartidos, asfalto, vegetación, barreras y roca de la costa. Continúa la estética de geometría simplificada. No se importaron modelos ni se cambió el kit familiar.

## Medición del motor

Sobre Costa, Brisa GT manual, sin tráfico, 15 m/s al empezar y gas 60 pasos de 1/60 s. Comparación plana en la recta de aceleración. La pendiente indicada es la inicial, no constante. Antes el primer paso daba 12 m/s² en los tres casos.

| Inicio | Primer paso (m/s²) | Tras 1 s (km/h) |
|---|---:|---:|
| Metro 50, +7,9 % | 11,23 | 94,75 |
| Llano | 12,00 | 97,20 |
| Metro 450, −10,0 % | 12,98 | 100,60 |

Se usa la diferencia de altura entre ejes proyectados, sin convertir el borde de una rampa en una bajada. Se ajustan empuje y crucero de ambos pilotos, no se resta agarre extra por subir en raid. La pendiente no da tracción en vuelo ni arranca un coche parado. El umbral del empuje del nitro sigue el ritmo sin pendiente para evitar un salto de potencia al coronar. Dunas conserva su propio cálculo de gravedad. No se pretende una simulación de caja de cambios o potencia real.

Validación desde la raíz con Node: `tests/disciplines.mjs`, `tests/offroad.cjs`, `tests/physics.cjs`, `tests/balance.mjs`, `tests/events.mjs`, `tests/geometry.mjs`. Los límites exactos de estela, freno y arrastre se aíslan en llano; se mantienen los recorridos con relieve. Se descartaron variantes con demasiadas victorias pasivas, pérdida de inercia o fases 91/92 sin superar. En el ajuste final pasan las 100 fases y seis licencias. Victorias sin intervenir frente a conducción activa en la muestra de balance: Dakar 3/15 y 10/15, Fórmula 3/6 y 4/6, kart 0/3 y 3/3, calle 2/9 y 9/9, copa 3/9 y 7/9. No son tasas de victoria de jugadores reales.

`python3 tools/bundle.py`, `node tests/offroad-browser.cjs` y `node tests/updates.cjs` correctos. `tests/wheels.cjs` y `tests/graphics.cjs` en Chromium 151 sobre el mismo render antes del ajuste final de crucero: 20 coches, perfiles y reserva en estela. Alto y Ultra siguen siendo costosos. No hay medición en Android físico ni publicación en Pages.
