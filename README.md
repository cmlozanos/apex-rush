# Apex Rush · Costa Esmeralda

Carrera arcade original de 2,7 km. Tres deportivos con aceleración, velocidad y manejo diferentes. Cinco rivales con ritmo y trazada propios; no hay choques entre coches. Dos rampas, puente, túnel y atajo derecho. La asistencia sigue la carretera y centra el coche si sueltas la dirección; arrimarte al borde reduce la velocidad.

## Jugar localmente

`make run` con Python 3 y abrir http://127.0.0.1:4196/ en el mismo equipo. No requiere compilación, cuentas ni descarga de recursos al jugar. La primera carga necesita el servidor para instalar el worker; después de la instalación la misma dirección funciona offline. Para usar una PWA desde otro dispositivo se necesita un origen seguro accesible desde él. No se incluye un despliegue.

Resuelve el reto inicial, elige coche y pulsa Correr. Aceleración automática. Mantén ◀ o ▶ (flechas), Freno (↓) para frenar o derrapar al girar con velocidad, Nitro (espacio) para gastar la reserva. Derrapar recupera nitro. En la franja turquesa mantente a la derecha para aprovechar el atajo. Pausa con Ⅱ o Escape. La llegada otorga diez puntos; puedes repetir o volver al garaje. Inicio regresa al garaje. El panel de adultos da acceso al catálogo. Juego sin sonido.

Family V2, perfil y retos locales de entrada y cada diez minutos proceden de `cmlozanos/home` (nitro-highway). [Pictogramas y atribución](READING_ASSETS.md) y [licencia de la fuente](family-v2/OFL.txt). No se envían respuestas al servidor.

## Validar

`make check` con Node 20: física a distintas cadencias, llegada, atajo, nitro, frenado y hashes de 100 pictogramas. `make browser` con servidor activo, Playwright 1.62.1 y Chromium disponibles (puede indicarse NODE_PATH y CHROME95_PATH). Usa perfil sintético de sumas, desconecta la red, corre e inspecciona el resultado. `SNAP` opcional: carpeta existente para capturas. Para comparar motores, `THREE_MODULE=/ruta/a/three.module.js make compare` con Three r160 local. No carga Three en el juego.

El microensayo mide 180 estados de carrera a 800×450, 80 bandas, seis coches simplificados, 20 iteraciones de calentamiento descartadas. Canvas lee un píxel; WebGL 1 espera con finish. No son operaciones equivalentes ni una medición de FPS del juego. En Chromium 95.0.4630.0 de escritorio el p95 fue 0,3 ms en Canvas y 6,3 ms en Three; en 151.0.7922.34 fue 0,2 ms en ambos. Se usa Canvas por compatibilidad sin WebGL. Falta medir GPU, memoria, temperatura y tacto en Android físico.

## Prototipo independiente 3D

Con el mismo `make run`, abre [Costa Esmeralda 3D](http://127.0.0.1:4196/prototype/). No sustituye la versión clásica. Requiere WebGL 1. Usa Three.js r160 local ([MIT](prototype/THREE-LICENSE.txt)), mallas agrupadas por tramo, colores de vértice y resolución interna máxima de 960 × 600. Un deportivo jugable, cinco rivales, 2,4 km. Comparte Family V2 y el perfil del juego; los puntos también se comparten. Caché y ámbito propios de `/prototype/`. Sin sonido ni despliegue.

- **Con ayuda** centra el vehículo al soltar. **Manual** deja al jugador compensar las curvas. Ambos aceleran automáticamente. Flechas laterales o botones para girar. Freno (↓) mientras giras para derrapar; doble freno por encima de 61,2 km/h para girar 360°. Escape pausa.
- **Nitro** (espacio): toca una vez, otra durante el aviso azul (0,50–0,80 s) para sincronizar o dos veces rápidas (hasta 0,30 s) para impulso explosivo o sobrecarga si estaba lleno. Frena para cortarlo. Recupera energía derrapando, girando y aterrizando.
- Entra por la derecha en la rampa del metro 400; sin pisarla no saltas. Elige lado antes del metro 800: en asistido también puedes deslizar sobre la escena durante el aviso. Los ramales se separan hasta 32 m, con diferente velocidad objetivo, y confluyen en el metro 1200. La rampa peraltada izquierda del metro 1550 inicia el tirabuzón. La simulación es arcade: el giro aéreo se programa al despegar, no hay dinámica de neumáticos individual. Contactos por proximidad y altura, con recuperación tras impactos fuertes.

`make check-3d` ejecuta modelo y sintaxis. `make browser-3d` con el servidor activo y los mismos requisitos de Playwright descritos arriba. [Evidencia y límites](docs/3d.md).
