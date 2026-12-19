# Apex Rush 3D

**[Jugar en el navegador](https://cmlozanos.github.io/apex-rush/)** · [Modalidades](docs/career.md) · [Análisis gráfico](docs/render-audit.md)

La web pública sirve únicamente la edición 3D. Abre el juego con conexión y espera a que termine la primera instalación antes de usarlo sin red. Necesita WebGL. No se publica en el catálogo Games. Las partidas locales no se transfieren entre orígenes.

## Publicación

El workflow Pages de `main` publica solo el precaché 3D. El código histórico de la raíz no se sirve. `make bundle` actualiza la huella de desarrollo. Para una nueva versión, en un checkout limpio con `.qa/apex-rush` ausente, ejecuta `python3 tools/pages.py > .qa-candidate.sha256`, comprueba la lista y prueba `.qa/apex-rush` en la ruta `/apex-rush/` antes de sustituir `tools/pages.sha256` por el manifiesto validado. No subas el directorio de pruebas. En otro checkout limpio `make pages` exige coincidencia completa de nombres y hashes y comprueba los pictogramas. Si hay diferencias se detiene antes de publicar. Para recuperar una entrega, restaurar fuentes y manifiesto de una versión 3D verificada mediante el flujo Git autorizado y comprobar de nuevo URL, alcance del worker y arranque offline.

## Archivo histórico · Costa Esmeralda (solo desarrollo)

Carrera arcade original de 2,7 km. Tres deportivos con aceleración, velocidad y manejo diferentes. Cinco rivales con ritmo y trazada propios; no hay choques entre coches. Dos rampas, puente, túnel y atajo derecho. La asistencia sigue la carretera y centra el coche si sueltas la dirección; arrimarte al borde reduce la velocidad.

### Jugar al archivo localmente

`make run` con Python 3 y abrir http://127.0.0.1:4196/ en el mismo equipo. No requiere compilación, cuentas ni descarga de recursos al jugar. La primera carga necesita el servidor para instalar el worker; después de la instalación la misma dirección funciona offline. Para usar una PWA desde otro dispositivo se necesita un origen seguro accesible desde él. No forma parte de la publicación.

Resuelve el reto inicial, elige coche y pulsa Correr. Aceleración automática. Mantén ◀ o ▶ (flechas), Freno (↓) para frenar o derrapar al girar con velocidad, Nitro (espacio) para gastar la reserva. Derrapar recupera nitro. En la franja turquesa mantente a la derecha para aprovechar el atajo. Pausa con Ⅱ o Escape. La llegada otorga diez puntos; puedes repetir o volver al garaje. Inicio regresa al garaje. El panel de adultos da acceso al catálogo. Juego sin sonido.

Family V2, perfil y retos locales de entrada y cada diez minutos proceden de `cmlozanos/home` (nitro-highway). [Pictogramas y atribución](READING_ASSETS.md) y [licencia de la fuente](family-v2/OFL.txt). No se envían respuestas al servidor.

### Validar el archivo

`make check` con Node 20: física a distintas cadencias, llegada, atajo, nitro, frenado y hashes de 100 pictogramas. `make browser` con servidor activo, Playwright 1.62.1 y Chromium disponibles (puede indicarse NODE_PATH y CHROME95_PATH). Usa perfil sintético de sumas, desconecta la red, corre e inspecciona el resultado. `SNAP` opcional: carpeta existente para capturas. Para comparar motores, `THREE_MODULE=/ruta/a/three.module.js make compare` con Three r160 local. No carga Three en el juego.

El microensayo mide 180 estados de carrera a 800×450, 80 bandas, seis coches simplificados, 20 iteraciones de calentamiento descartadas. Canvas lee un píxel; WebGL 1 espera con finish. No son operaciones equivalentes ni una medición de FPS del juego. En Chromium 95.0.4630.0 de escritorio el p95 fue 0,3 ms en Canvas y 6,3 ms en Three; en 151.0.7922.34 fue 0,2 ms en ambos. Se usa Canvas por compatibilidad sin WebGL. Falta medir GPU, memoria, temperatura y tacto en Android físico.

## Apex Rush 3D · garaje y circuitos

Con `make run`, abre [Apex Rush 3D](http://127.0.0.1:4196/prototype/). Es la fuente de la versión pública. Usa WebGL 1, Three.js r160 local ([MIT](prototype/THREE-LICENSE.txt)) y el perfil, retos y puntos de Family V2. Caché propia. Si vienes de la versión antigua, recarga con conexión para que el navegador detecte el nuevo worker y vuelve a cargar una vez instalado. En adelante el juego busca cambios al abrir, recuperar el foco o la conexión, volver a Inicio y cada minuto en el menú visible. Una actualización completa se aplica en el menú, sin cortar la carrera ni borrar datos.

- **[Carrera y copas](docs/career.md)**: 100 fases en diez temporadas, Escuela y Taller. En el [menú](docs/menu-3d.png) toca Dakar, Fórmula 1, Dunas, Karting o Urbano. En el selector toca un coche y arranca directamente con Automático o Manual.
- **Garaje**: cambia con las flechas o deslizando el nombre; arrastra el coche para girarlo o usa los controles de giro. Las barras comparan velocidad, aceleración, agarre, derrape, nitro, resistencia y salto. Hay veinte carrocerías, pintura de fábrica y seis colores. Confirma con Elegir. Se recuerdan coche, pintura y última modalidad en el dispositivo si se permite almacenamiento. La pista se conserva durante la sesión.
- **Circuitos**: cambia con las flechas o desliza el escenario. 24 trazados en ocho escenarios. Las curvas, pendientes, rampas y bifurcaciones dependen de la pista y la prueba.
- **[Disciplinas](docs/career.md#disciplinas)**: Fórmula 1 y Karting recorren circuitos cerrados; Dakar sigue etapas y Dunas permite explorar libremente. No hay nitro en esas cuatro modalidades. Pruebas → Urbano · Nitro conserva el impulso arcade.
- **[Automático](docs/automatico.png)** en Arcade: solo hay freno y palanca de turbo. El coche acelera y centra automáticamente. Desliza hacia un lado en la escena para moverte, elegir un ramal o enfilar una rampa. Mantén Freno en curvas para derrapar. **[Manual](docs/manual.png)**: sin pisar Gas (↑) no sales. Arrastra el aro del volante o mueve el centro horizontalmente para girar de forma proporcional; al soltar vuelve al centro. También sirven ← y →. Frena con el pedal ancho (↓). Mantener freno tras detenerse permite retroceder hasta la salida. Combina giro y freno para derrapar. Doble freno por encima de 61,2 km/h para girar 360°. Escape pausa.
- **Turbo**: desliza la palanca hacia arriba y suelta (teclado: espacio). Repite durante el aviso azul para sincronizar o haz dos activaciones rápidas para impulso explosivo o sobrecarga si estaba lleno. En manual mantén Gas. El freno corta el impulso. Se recarga con derrapes, giros y aterrizajes.
- En Costa Esmeralda, carrera rápida: rampa derecha en el metro 400, bifurcación en el 800 y reunión en el 1200. La rampa izquierda del 1550 inicia el tirabuzón. El giro es programado y las colisiones se aproximan por posición y altura. Sin sonido.

`make check-3d` valida modelo y sintaxis. `make browser-3d`, `make layout` y `make tablets` con servidor activo, Playwright y Chromium como arriba. [Validación de la ampliación](docs/tablets.md) · [Primer prototipo, histórico](docs/3d.md).

### Adelantar en automático

[Minimapa, giro de ruedas y balance por modalidad](docs/career.md#ritmo-de-carrera-ruedas-y-minimapa--fd2c0febef9e478c). La flecha amarilla marca tu coche; los puntos naranjas, tus rivales. En Karting y Fórmula 1 busca el interior de las curvas. En Dakar mantén las ruedas en la pista compactada.

**Carrera rápida arcade:**

Prueba a subir una sola vez la palanca cuando la barra de carrera esté a la mitad. No hace falta sincronizar un segundo toque ni acertar una rampa. En ambos modos el turbo añade aceleración mientras tenga energía, sin un tope de velocidad de impulso. Al agotarlo, la velocidad vuelve gradualmente al ritmo de crucero. Frenar sigue teniendo prioridad. En automático los rivales dejan algo más de margen, la recuperación es más rápida y el rebufo se aprovecha a menor velocidad. No se ajustan posiciones ni se concede la victoria por defecto.

`make check-3d` mantiene la comparación de los 12 coches iniciales en las ocho pistas originales: sin intervención y con un único turbo perfecto de salida no ganan; con un impulso normal en los metros 500, 1000, 1200 o 1600, sin otras acciones, ganan en los 384 casos simulados. Son recorridos deterministas sin errores de conducción, no una garantía de victoria para cualquier partida. `node tests/drive.cjs` añade una carrera offline con Tiburón frente a Cometa usando la palanca táctil a mitad de Costa Esmeralda.

### Rebufo y calidad 3D

Sigue a un rival por el mismo ramal y alinea tu coche con él. El [rebufo](docs/rebufo.png) recarga hasta un 18 % de depósito por segundo a 5–menos de 10 m, 12 % a 10–menos de 20 m y 6 % a 20–35 m. Depende de la velocidad y la alineación. Solo cuenta el mejor rival. En estela válida se suspende el consumo de turbo y la carga sigue subiendo, incluso por encima del 100 %. El porcentaje extra se ve sobre la palanca. La estela también da empuje al acelerar, con o sin turbo. Al salir vuelve el consumo normal y se aprovecha el excedente. No recarga por debajo de 5 m, al chocar, en vuelo, en sentido contrario ni a través de rampas.

Adultos → Calidad gráfica permite elegir Ligero, Equilibrado, Alto o Ultra durante la sesión. Adaptativa es la opción inicial y ajusta la calidad según los tiempos de cuadro. Si hay tirones, prueba Ligero. Alto y Ultra utilizan un filtro adicional de bordes. No se sustituyen controles ni se altera la física. [Comparación y pruebas](docs/quality.md).


### Actualizaciones y mediciones

Tras editar recursos 3D, ejecuta `make bundle` y `make check-3d`. La huella SHA-256 abreviada cubre los recursos enumerados por `prototype/sw.js` y los pictogramas. Añadir cualquier nuevo módulo al precaché. `make bundle` actualiza la marca en el HTML y el worker; la comprobación falla si no coinciden. La URL del worker no cambia. Se fuerza la descarga de la nueva revisión sin reutilizar la caché HTTP. No se purgan las cachés previas ni las de otros juegos. [Pruebas de transición y dinámica](docs/boost.md).
