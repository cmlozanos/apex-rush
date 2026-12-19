# Brisa GT en Costa Esmeralda · prueba local

Base `10b9fbb` (izquierda) frente a `e6697ab0208bad84` (derecha). Chromium 151.0.7922.34, WebGL 1, Alto, 1280 × 800 y dibujo 1214 × 758. Misma partida nueva, sin pintura personalizada. Garaje recortado a escala 1:1. En carrera se avanza `tick` 220 veces a 60 Hz, conducción automática, 157 km/h en ambos casos. Las capturas no miden fluidez.

![Detalle de garaje](zoom.jpg)
![Misma curva](pair.webp)

En la rama de prueba: retrovisores, rejilla, luz de freno y difusor del Brisa desde Equilibrado; postes, vegetación y variación de rugosidad simulada en la costa. El Brisa en la primera pista arcade usa el lote de huellas con humo al derrapar, sin partículas con movimiento reducido. No hay una nueva regla física. El filtro de Alto reutiliza cuatro vecinos en lugar de tomar dos muestras adicionales; afecta a todas las escenas en ese perfil. Ultra conserva el filtrado direccional original.

## Experimento aislado: ¿basta con pasar a GLB?

![Material actual, físico uniforme, físico con mapas](materials.jpg)

Izquierda: material actual. Centro: geometría original del Brisa de Alto serializada en memoria como GLB (358 960 bytes sin compresión), cargada con GLTFLoader r160, `MeshPhysicalMaterial`, entorno HDR sintético de 256 × 128 prefiltrado con PMREM. Derecha: mismo GLB, con UV por acabado y eje longitudinal, dos texturas de datos 256 × 256 para rugosidad/metalicidad y normales, conservando las luces sin sombrear. Cámara (3, 1.68, 6), objetivo (0, .65, 0), 960 × 600. Las tres vistas estáticas: 12 llamadas y 13 638 triángulos incluida la pista; cero errores GL. No incluye el coste de generar el entorno en esas llamadas. No es una partida ni prueba de rendimiento móvil.

El GLB conserva la silueta, no la mejora por sí solo. El material único oscurece las luces; la tercera variante las recupera, pero pierde contraste en la parte baja. No se incorpora el cargador al juego ni se sustituyen ruedas animadas, pintura y frenos por una malla estática. Para decidir haría falta una carrocería original de mayor detalle y comparar con esas funciones activas. No hay descarga de modelos comerciales.

## Coste en movimiento

Mismo navegador, ventana y conducción, reloj real, sin capturas. Siguiendo el procedimiento de [90 callbacks](../README.md), se midieron las últimas 60 diferencias, en orden candidato, base, base, candidato. Cada vez Alto y después Equilibrado. Mediana / p95 en ms:

| Perfil | Candidato 1 | Base 1 | Base 2 | Candidato 2 |
|---|---|---|---|---|
| Alto | 41,7 / 50,1 | 49,9 / 58,3 | 50,0 / 66,7 | 50,0 / 58,5 |
| Equilibrado | 33,3 / 41,7 | 25,1 / 33,4 | 25,0 / 33,5 | 25,1 / 33,4 |

Alto mejora el p95 en ambas parejas pero no sostiene la mejora de mediana. Equilibrado empeora en la primera. No se ha demostrado resolver la regresión anterior de Chromium 95. No hay tablet conectada. No se cambia la calidad automática.

## Interacción actual, no maqueta

![Inicio, Fórmula, carrera, pausa, vuelta al selector y destino de salida de Urbano](flow.jpg)

Las cinco primeras vistas siguen Inicio → Fórmula → Automático → Pausa → Salir. La sexta es **otro recorrido**: volver a Inicio → Urbano → Automático → Pausa → Salir termina en Pruebas. El garaje seguía mostrando Vórtice. No se cambió el flujo.

`python3 tools/bundle.py` y `node --experimental-default-type=module tests/geometry.mjs` correctos (100 mallas, 24 pistas y nueve especiales, humo y reinicio). `node tests/{navigation,wheels,disciplines,updates,graphics}.cjs` ejecutados individualmente en Chromium 151: navegación, ruedas, mapa, offline, actualización, perfiles, modelos y rebufo correctos. Pruebas sobre `/prototype/`, no paquete Pages. Sin promoción.
