# Garaje y circuitos · validación local 17/12/2026

[12 coches](garage-12.jpg) · [8 escenarios](tracks-8.jpg). Capturas reales del selector en Chromium 95. La carrera clásica y su caché no se han cambiado.

- `make check-3d`: 12 × 8 × 2 recorridos del modelo completados y ganados con el controlador de prueba, 96 negativos con solo impulso inicial sincronizado sin ganar. Comprueba también diferenciación de parámetros, entrada manual sin aceleración, marcha atrás, bifurcaciones, alturas, saltos, derrape, impactos, pausa de resultado y límites de nitro. Esto no equivale a jugar todas las combinaciones en navegador.
- `make browser-3d` tras `make run`: Chromium 95.0.4630.0 (Mac ARM 917397, SHA-256 verificado) y 151.0.7922.34. Costa Esmeralda, 1024 × 600, red desconectada tras instalación, suma con perfil sintético, nitro, adultos, desvío por gesto, llegada en segundo lugar (50,00 y 50,02 s), puntos y segunda salida manual con 360. Prueba adicional de derrape multitáctil con gas por teclado, cancelación, gestos para salto y tirabuzón. No se ha probado migrar una PWA instalada en Android.
- `make tablets` con Playwright 1.62.1, cambiando de coche y pista en cada tamaño y sin red tras la carga inicial: menú, garaje, pintura, giro, circuito, conducción manual y asistida. Botones del juego visibles, centro alcanzable, ancho de texto y tamaño mínimo 44 px. Recarga final con coche, color y modalidad conservados. Corregidos texto de botones en pantalla estrecha y cámara sobre los pedales. Una ejecución intermedia con el escenario aún en construcción falló por una función ausente; se repitió con el módulo completo.

## Intervalos entre frames de navegador, ms

DPR 1, emulación táctil en escritorio. Últimos 79 intervalos de 150 frames (260 a 2560 × 1600) durante aceleración manual. Columnas: resolución de dibujo al final y mediana / p95. Presupuesto dinámico de 320.000 a 1.440.000 píxeles según p95 de ventanas de 60 frames; solo afecta al lienzo 3D. Cambia el contenido entre filas y hubo procesos concurrentes; no comparar motores como benchmark controlado.

| Área CSS | Lienzo 95 | ms 95 | Lienzo 151 | ms 151 |
|---|---|---|---|---|
| 600×320 | 600×320 | 16.7 / 16.7 | 600×320 | 9.0 / 25.3 |
| 800×480 | 800×480 | 16.7 / 16.7 | 800×480 | 16.7 / 25.9 |
| 960×540 | 960×540 | 16.7 / 16.7 | 754×424 | 16.7 / 33.2 |
| 1024×600 | 1024×600 | 16.7 / 16.7 | 739×433 | 25.0 / 41.6 |
| 1024×768 | 1024×768 | 16.7 / 33.3 | 653×489 | 24.9 / 41.6 |
| 1280×800 | 1280×800 | 16.7 / 33.3 | 715×447 | 16.7 / 25.6 |
| 1366×1024 | 876×657 | 16.7 / 33.3 | 653×489 | 16.6 / 25.3 |
| 1920×1080 | 1011×569 | 33.3 / 33.3 | 754×424 | 17.3 / 33.5 |
| 2560×1600 | 715×447 | 33.3 / 66.7 | 715×447 | 25.1 / 41.6 |
| 600×960 | 600×960 | 16.7 / 16.7 | 447×715 | 24.0 / 33.3 |
| 768×1024 | 768×1024 | 16.7 / 16.7 | 489×653 | 16.7 / 25.0 |
| 800×1280 | 758×1214 | 16.7 / 33.3 | 447×715 | 25.0 / 41.7 |
| 1080×1920 | 569×1011 | 33.3 / 50.0 | 424×754 | 16.7 / 33.3 |
| 390×844 | 390×844 | 16.7 / 16.7 | 384×832 | 8.4 / 17.5 |

Adicional en Chromium 151, DPR 2: 1024×768 y 768×1024, controles y persistencia correctos, intervalos 25,0 / 33,5 y 25,1 / 58,1 ms. Hay tirones en áreas grandes: el primer sondeo de 2560×1600 en 95 dio 50 / 83,3 ms y la muestra más larga 33,3 / 66,7 ms. No garantiza 30 FPS sostenidos. ADB sin dispositivos: faltan GPU, memoria, temperatura, navegador, instalación y tacto en tablet física. Sin WebGL 1 usar la carrera clásica; no se afirma compatibilidad universal.
