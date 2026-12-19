# Qué limita la imagen de Apex Rush 3D

Paquete Pages `e301baf855dbb530` · fuente de juego `6afcdf7` con entrada 3D sin enlace a la edición antigua. No se modificó el motor para esta prueba.

## Mismo encuadre y distinto presupuesto

Brisa GT en manual, salida de Costa Esmeralda, sin gas, rivales en marcha. Ventana 1600 × 1000 CSS, escala de dispositivo 1, WebGL 1. Para reproducir: en Adultos seleccionar cada calidad, volver a la salida y medir 90 callbacks de `requestAnimationFrame`, descartando los primeros 30. Intervalo mediano / p95 en ms; incluye navegador, GPU y carga del equipo. No es una medición de una tablet física. Se probaron las rutas públicas en local y la recarga offline con el paquete final en ambos motores.

| Perfil | Dibujo | Chromium 95 | Chromium 151 |
|---|---|---|---|
| Ligero | 715 × 447 | 16,7 / 16,7 | 8,3 / 8,4 |
| Equilibrado | 960 × 600 | 16,7 / 16,7 | 8,3 / 16,7 |
| Alto | 1214 × 758 | 16,7 / 33,3 | 25,0 / 33,3 |
| Ultra | 1517 × 948 | 33,3 / 50,0 | 33,2 / 33,5 |
| Adaptativo inicial | 960 × 600 | 16,7 / 16,7 | 8,4 / 16,7 |

[Equilibrado](render-balanced.png) · [Ultra](render-ultra.png). En Equilibrado se dibuja el 36 % de los píxeles de la ventana; la interfaz HTML conserva resolución nativa. En Ultra se leen mejor los bordes pero el firme sigue uniforme. No se puede atribuir la diferencia de tiempos solo a la resolución: también cambian el detalle de las mallas, la distancia de dibujo y la pasada de bordes. La adaptación necesita dos ventanas rápidas de 60 cuadros para subir un nivel.

## Diagnóstico y experimentos propuestos, no desplegados

1. **Luz y materiales.** `prototype/world.js` usa `MeshBasicMaterial` y color por vértice. `car.js` añade reflejos analíticos con un azul constante: la carrocería no recoge el cielo de cada trazado. `main.js` usa una sombra elíptica y `dunes.js` un disco. Probar primero sombras de contacto bajo las ruedas, oscurecimiento de juntas y reflejo de cielo y terreno según la escena. Diferenciar goma, cristal, metal y pintura. El [ejemplo de coche de Three.js r160](https://github.com/mrdoob/three.js/blob/r160/examples/webgl_materials_car.html) usa entorno, barniz y oclusión de contacto. No requiere copiar su vehículo ni adoptar todos sus costes.
2. **Firme y profundidad.** Las marcas son polígonos sobre colores planos, faltan variaciones de pavimento, sombras del entorno y desgaste. Probar texturas pequeñas repetibles con mipmaps y detalle cercano. Comparar una capa de siluetas lejanas con añadir más objetos, como principio de composición de [JavaScript Racer](https://codeincomplete.com/articles/javascript-racer/). [TurboWave](https://drleria.itch.io/turbowave) y [Cardboarder](https://cardboarder.racing/) ilustran direcciones artísticas distintas, no benchmarks comparables.
3. **Coste.** `quality.js` y `edges.js` limitan resolución y reservan el filtro de bordes para Alto/Ultra. Mantener geometría agrupada y limitar trabajo por fragmento, según [MDN](https://developer.mozilla.org/en-US/docs/Web/API/WebGL_API/WebGL_best_practices). Aislar cada mejora en LOCAL con el mismo coche, cámara y resolución; medir p95, memoria y llamadas antes y después, en curva y en salida. No subir la calidad mínima, cambiar de motor ni forzar Ultra sin validar la GPU de los niños.

[Comparativa posterior a igual resolución y mediciones en movimiento](graphics/README.md)
