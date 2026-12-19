# Carrera y copas de Apex Rush 3D

En el [menú](menu-3d.png), pulsa **Dakar** o **Fórmula 1**, elige coche y pulsa **Automático** o **Manual**. En Automático el coche acelera y se centra solo. En Manual hay que mantener Gas y girar con el volante. Los dos permiten frenar. La palanca de nitro se reserva para las pruebas arcade.

## Disciplinas

- **Fórmula 1** → monoplaza → Automático o Manual. [Salida y meta](formula-laps.png) coinciden físicamente. Cada uno de los tres grandes premios tiene **dos vueltas**, no dos etapas. Cada vuelta tiene tres sectores. En meta puedes comparar ambas y ver la mejor. Los récords de una pasada se conservan por separado.
- **Dakar** → [cinco vehículos](raid-grid.png). Dakar y Dunas usan la misma selección de 2027. Sin licencias oficiales ni pilotos representados. El camino compacto es más rápido que la tierra, grava, arena, arena profunda, dunas y roca exteriores. No hay rampas artificiales. Balizas guiadas y copa por puntos, no clasificación oficial por tiempos.
- **[Dunas](dunes.png)** → elige uno de los cinco. Conduce en cualquier dirección, sin rivales, vuelta, premios ni meta. Automático mantiene el gas y tú usas el volante. En Manual, frena hasta detenerte y mantén el freno para retroceder. Recolocar endereza el vehículo en el sitio. Los vuelcos también se recuperan solos. Los sectores del paisaje se reutilizan a medida que avanzas.
- **[Karting](kart.png)** → dos vueltas en kart, cinco rivales, dirección corta y barreras bajas. El objetivo es ganar. Las tres variantes miden 900, 1020 y 1140 m, según el grupo del circuito seleccionado. En Karting y Fórmula hay rebufo pero no se convierte en nitro.
- **[Urbano · Nitro](street.png)** → consigue podio en la variante urbana. Sin rampas; el recorrido de cada ramal depende de la curva y de tu línea. La reserva puede superar el 100 % en rebufo. Acrobacias conserva las rampas y los giros. En Carrera rápida las reglas son arcade aunque elijas un coche de competición.

## Dakar 2027 y navegación

Las referencias de la [lista de inscritos](https://www.dakar.com/en/competitors) identifican las tripulaciones, no homologan diseños ni estadísticas. Coches originales, prestaciones arcade. Las cinco plazas del garaje conservan sus identificadores para mantener mejoras, pintura y partidas. Los récords antiguos conservan el texto histórico.

| Dorsal | Piloto y copiloto | Modelo |
|---|---|---|
| [214](https://www.dakar.com/en/competitor/214) | Fernando Alonso y Marc Coma | [Aston Martin AMR Dreadnought](raid-grid.png) |
| [225](https://www.dakar.com/en/competitor/225) | Carlos Sainz y Daniel Oliveras | [Ford Raptor T1+](raid-ford.png) |
| [211](https://www.dakar.com/en/competitor/211) | Cristina Gutiérrez y Marc Solà | Santana 400 T1+ |
| [212](https://www.dakar.com/en/competitor/212) | Laia Sanz y Maurizio Gerini | Ebro S800 XRR |
| [202](https://www.dakar.com/en/competitor/202) | Henk Lategan y Brett Cummings | Toyota Hilux GR |

El sexto participante de la copa es [Akira Miura y Armand Monleón, Hilux GR 204](https://www.dakar.com/en/competitor/204), solo rival. Cada dorsal aparece una vez en la parrilla.

**[Pausa](pause-raid.png)** o Escape detiene la conducción. Continuar o Escape reanuda. Salir de la prueba descarta el tramo en curso sin puntuar; vuelve al selector, la copa, las fases, las licencias, las pruebas o el inicio según el caso. No se recupera la carrera a medias. Abandonar la copa es otra acción con confirmación. La casa abre Inicio. La flecha vuelve; en Garaje y Circuitos deshace la selección no confirmada. Elegir la acepta.

`make layout` incluye los recorridos táctiles de `tests/navigation.cjs`, con almacenamiento aislado y sin red tras cargar. Para controles y cambios de orientación, `make tablets`; para etapas guardadas y cancelación de abandono, `node tests/cups.cjs`. El servidor local debe estar en marcha. La comprobación de `tests/offroad.cjs` ahora exige el coeficiente 4×4 también al Ebro: la plaza 13 ya no corresponde al buggy anterior.

## Interfaz de tablet · 368d5924e62bc047

Las cinco carátulas son renders de los vehículos de Apex y se incluyen en la caché. La misma modalidad sigue accesible desde Pruebas. [Selector compacto](raid-compact.png) · [selector vertical](raid-portrait.png). La ficha muestra velocidad, agarre y aceleración de base, no km/h ni efectos de taller. La franja turquesa señala el coche; el botón amarillo recuerda el último control. Pausa muestra el coche y los mandos de la prueba, sin reiniciarla.

En F1 se muestran vuelta, sector y tiempo; Karting simplifica el seguimiento a vuelta y tiempo. En Contrarreloj el récord corresponde al mismo coche, pista y control. Si existe fantasma, los metros con signo comparan el avance con la repetición interpolada (+ por delante, − por detrás). En Acrobacias el combo de giros en un vuelo es informativo, sin cambios de puntos. Dunas deja libre el centro y solo añade Recolocar al velocímetro y los mandos.

| Flujo | Evidencia LOCAL | Límite |
|---|---|---|
| `make layout`, `make tablets` | Chromium 95 y 151, 14 tamaños CSS en cada uno. Menú, cinco coches sin desbordamiento en Dakar, controles ≥44 px, pausa y reanudación. En 600×320 y 768×1024 se lanzan los cinco con ambos controles, más los otros cuatro accesos. | Tacto emulado; no se certifica Android físico. |
| Cambio entre disciplinas | La primera secuencia Dakar → Dunas falló en ambos navegadores al ocultar el polvo sin vehículo. Corregida; ambos repiten offline con Recolocar y volante visibles. | El selector no altera coches ni copas guardadas. |
| `tests/updates.cjs`, `tests/disciplines.cjs`, `tests/stunts.cjs` | Chromium 95: actualización diferida, pausa, orientación y cancelación multitáctil. Contrarreloj manual con datos sintéticos: sin marca previa, luego récord 52,5 s y diferencia −10 m. | La marca sintética prueba la lectura, no es un récord de jugador. |
| `make cups`, `tests/career.cjs`, `tests/graphics.cjs` | En la iteración anterior del rediseño (cdbde509b099d3e5) pasaron las dos mangas iniciales, reanudación, taller, garaje y estela. En la final se repitieron los recorridos de selección afectados y la actualización del paquete. | No se repitieron las copas completas por un cambio de presentación. |

## Tres pruebas por copa

- [Dakar · Rally raid](raid.png): Elige uno de los cinco 4×4 de 2027. La flecha anticipa el giro; la distancia indica cuánto falta para la próxima baliza. Se cuentan al avanzar por la ruta, sin exigir precisión lateral. Arena, dunas, roca y grava alternan cada 300 m.
- [Fórmula 1](formula.png): Vórtice prioriza la recta; Cénit gana agarre en curvas rápidas. Mantén las ruedas en asfalto: los pianos vibran y reducen la adherencia. No hay rampas. Compara los tres parciales en meta.
- Campeonato: serie general que parte de la pista seleccionada. Las tres copas tienen clasificaciones independientes. Cada manga otorga 10, 7, 5, 3, 2 o 1 punto por puesto. **Continuar copa** recupera la siguiente salida, no una carrera a medias. Abandonar exige confirmación.

Son modelos originales de conducción arcade. No se reproducen vehículos licenciados, mapas reales, navegación libre de raid, estrategias de neumáticos ni paradas en boxes.

## Avanzar a tu ritmo

Carrera reparte 100 objetivos en diez temporadas sobre 24 trazados. Primero basta llegar; después se piden adelantamientos, tiempos, derrapes y combinaciones. Cada dos fallos se suaviza el reto hasta tres veces, sin cambiar el orden de llegada. En [meta](stage.png) puedes repetir o pasar a la siguiente fase si has cumplido el objetivo. Escuela ofrece seis licencias.

También puedes elegir Clásica (dos vueltas), Sprint, Contrarreloj, Rey del derrape, Radares, Acrobacias, Eliminación, Duelo, Aceleración (en Manual, pulsa +Marcha o E), Rebufo, Campeonato o Conducción libre. Carrera rápida no bloquea pistas ni coches.

El taller tiene diez mejoras de tres niveles y ocho opciones estéticas. Las monedas y XP no se compran ni sustituyen los puntos educativos. El progreso se guarda en `apex-3d-progress` en el navegador local. No se sincroniza entre dispositivos. Borrar los datos del sitio elimina esa partida.

## Verificación local · 6ed73454dc6a9ddc

| Responsable | Comprobación | Resultado |
|---|---|---|
| Física | `make check-3d`: cambios de vuelta, seis parciales, retroceso, doblados, llegada interpolada, contactos, 42 combinaciones de raid y F1, 100 mallas y geometría de 24 + 9 pistas | Pasó. Incluye Carrera y persistencia. El primer intento trataba el número de vueltas como metros múltiplos de cinco; ahora se comprueban por separado. |
| Exploración | `tests/dunes.mjs`, 120 s simulados por modelo tras marcha atrás y giro completo | 3967–4920 m acumulados, sin sustituir geometrías. No mide FPS. |
| Integración | `make cups` Chromium 95 offline: selección, conducción, control de pausa, salidas de pista y continuidad de las copas. `tests/disciplines.cjs` también en 151 | Primer Dakar 54,18 s; primer GP 38,50 + 35,90 = 74,40 s. Ambos primeros en automático en esta ejecución. |
| Regresión | `tests/updates.cjs`, `tests/graphics.cjs`, `tests/career.cjs` en 95 | Cambio de versión, 20 vistas del garaje, perfiles, estela y avance offline correctos. |
| Pantallas | `tests/tablets.cjs` en 95 y 151, 14 tamaños por navegador | Sin errores de controles de la matriz general. Medianas de hasta 58,3 ms con pruebas simultáneas; no garantiza fluidez ni cubre cada modalidad en cada ancho. Pendiente Android físico. |

## Evidencia histórica · d41c20b9d74a517a

- `make check-3d`: controlador automático con recarga entre 100 fases, seis licencias, copas, guardado y errores de almacenamiento. 24 llegadas especiales (4 coches × 3 pruebas × 2 controles). Mallas: 80 variantes y 24 pistas más seis especiales. No es una prueba con niños.
- Con servidor local y Playwright, `make browser-3d` en Chromium 95 y 151: actualización diferida y offline, avance de fase 1 a 2, taller, controles, turbo y gráficos. `make cups` en Chromium 95: primera manga offline de cada especial, recarga, continuidad y clasificaciones independientes.
- `make tablets` comprueba geometría táctil, selección y movimiento en 14 tamaños CSS de escritorio emulado. No certifica GPU, temperatura, multitáctil físico ni FPS en Android. Para tirones, usa Calidad adaptativa o Ligero.

## Fuera de pista · 17/12/2026 · df5d35c15953dec8

Ampliación local aprobada («sí» a los cinco apartados). En las dos copas especiales ya no hay bifurcación forzada. En Automático encadena deslizamientos hacia el mismo lado y deja de deslizar para volver. En Manual dirige el coche de vuelta. La cámara acompaña la salida. Los circuitos generales conservan sus guardarraíles.

- [Dakar](raid-offroad.png): hasta 30 m a cada lado del eje, con tierra junto al recorrido y terreno natural más allá. Puedes acortar por el interior de las curvas, esquivar las rocas grandes o saltar crestas a velocidad suficiente. Las balizas son guías, no paredes. Cerca del límite exterior el desplazamiento lateral se atenúa sin invertirlo. No es mundo abierto.
- [Fórmula 1](formula-offroad.png): piano, escapatoria, hierba y grava antes del muro visible a 15 m del eje. A alta velocidad, un giro brusco en Manual puede provocar un trompo. No da turbo de acrobacia.
- Se muestrea el suelo bajo cada rueda y se combinan agarre delantero, deslizamiento trasero y resistencia por lado. La velocidad objetivo cambia sin imponer un corte instantáneo. La IA usa los mismos coeficientes y obstáculos con su propio control de dirección. Es una aproximación arcade, no cuatro suspensiones mecánicas simuladas.

| Trabajo | Responsable | Criterio y evidencia local | Estado |
|---|---|---|---|
| Física y trazado | Apex Rush | `make check-3d`: antes fallaba el cruce de 5,5 m sin rivales. Ahora se cruzan ambos lados en ambos controles. A 60 m/s tras 1 s con gas, Vórtice en grava 43,1 m/s; Duna Norte en arena 56,73 m/s. Dos escenarios distintos, no una medición real. | Verificado |
| Navegación y efectos | Apex Rush | `make cups`: gestos offline en 1024×600 (Chromium 95 y 151), primera manga y reanudación de cada copa en 95. Capturas anteriores. `tests/updates.cjs` y `tests/graphics.cjs` en 95. | Verificado |
| Controles | Apex Rush | `make tablets` en Chromium 95 y 151: 14 tamaños por motor, sin errores de UI; matriz general, no cada copa en cada tamaño. Hubo medianas de hasta 50 ms por cuadro en adaptativo con tareas concurrentes. | Verificado en emulación |
| Rendimiento en dispositivo | Apex Rush | Medir fluidez sostenida y tacto en Android; sin tablet conectada por ADB. | Pendiente |

## Ritmo de carrera, ruedas y minimapa · fd2c0febef9e478c

En [Fórmula 1](minimap.png) y Karting el mapa enseña la vuelta entera. Para [Dakar](minimap-compact.png) y recorridos abiertos muestra el entorno del coche, incluidos desvíos. La flecha amarilla es el jugador; los puntos naranjas indican rivales activos. La barra superior mantiene la referencia de los que quedan fuera de la ventana. En circuitos la barra representa la vuelta, no la clasificación: consulta el puesto junto al velocímetro. Dos coches cercanos pueden superponerse a esta escala. Dunas sigue sin circuito ni rivales. Se reutiliza la polilínea de circuito y se actualiza el mapa como máximo unas 12 veces por segundo de simulación.

Las ruedas giran por distancia firmada y radio; solo el eje delantero orienta la dirección. El modelo conserva la fase al cambiar de detalle, sin un objeto ni una llamada de dibujo por rueda. La repetición usa la distancia del fantasma, sin inventar una entrada de volante no grabada.

### Comparación con 88ef588

`node --experimental-default-type=module tests/balance.mjs` simula a 60 Hz sin mejoras. Misma salida en automático, sin intervenir o anticipando la curva 18 m y buscando el interior. En los dos modos arcade de esta muestra, la segunda estrategia también pulsa nitro cerca del metro 600. Se cruzaron las tres variantes con todos los coches deportivos de su categoría y con Brisa, Rayo y Tiburón en Urbano y Campeonato. La ventaja se mide frente al primer rival cuando el jugador alcanza el 80 % del recorrido, con signo negativo si va detrás.

| Modalidad | Victorias sin intervenir antes → ahora | Ventaja media antes → ahora | Victorias con conducción activa ahora |
|---|---|---|---|
| Dakar | 15 → 5 de 15 | +154 → −18 m | 11/15 |
| F1 | 5 → 2 de 6 | +189 → −14 m | 6/6 |
| Karting | 3 → 0 de 3 | +563 → −18 m | 3/3 |
| Urbano | 9 → 3 de 9 | +364 → −10 m | 9/9 |
| Campeonato | 8 → 3 de 9 | +61 → −13 m | 7/9 |

Los rivales usan modalidad, coche, piloto y dificultad, no un cambio de ritmo según el puesto del niño. Se conserva el ajuste tras fallos en Carrera. La primera calibración bloqueaba fases de aceleración y eliminación en el controlador de prueba. Se corrigió antes de aceptar el ajuste. La prueba de Karting dejó de apuntar a las rampas inexistentes y ahora exige ganar tomando curvas. Carrera rápida se valida por separado y sigue admitiendo una victoria con un solo impulso bien colocado. Los resultados no miden la tasa de victoria de niños ni cubren todas las mejoras del taller.

| Componente | Responsable | Comprobación LOCAL |
|---|---|---|
| Modelo y eventos | Apex Rush | `make check-3d`: 100 fases con recarga, seis licencias, 42 combinaciones deportivas, casos de rebufo, progresión y geometría. |
| Render y navegación | Apex Rush | `node tests/wheels.cjs`: Chromium 95 y 151 en escritorio. Compara píxeles de 20 coches a detalle 1 en reposo, avance, reversa y giro. Comprueba una llamada de dibujo por coche sin llama, minimapa en movimiento y en pausa, y solapamientos del mapa con controles en 14 tamaños de Dakar. |
| Integración | Apex Rush | `node tests/cups.cjs` y `node tests/updates.cjs` en Chromium 95: primera manga de Dakar y F1, continuidad sin red y actualización diferida. Pendiente medir fluidez en tablet física y jugar en familia. |

[Revisión LOCAL: preparación, semáforos, navegación y podios](flow/README.md)

## Física por modalidad · revisión local 9bd47de8ad0aebce

Simulación a 60 pasos/s, sin piezas. No son medidas de coches reales. Frente a `ae6807f`:

- **Urbano y arcade:** Brisa GT, pista 0, 100 m, sin tráfico, automático, 72 km/h y 12 pasos frenando y girando a la derecha. Antes acababa a 80,64 km/h al perseguir una velocidad objetivo superior a la actual. Ahora queda a 67,68, con derrape. Se reutiliza la retención del derrape manual. También prevalece el freno durante el giro de 360° y el trompo de Fórmula. Sin cambios en depósito, impulso o vuelo acrobático.
- **Fórmula y kart:** con la misma entrada, Vórtice termina a 54,36 km/h, Cénit a 54,22 y Chispa a 54,72. No entran en derrape arcade. Se mantienen carga aerodinámica de los monoplazas, dirección corta del kart y rebufo sin nitro. En el ensayo de `offroad.cjs`, tras un segundo desde 216 km/h, monoplaza en grava a 158,93 km/h y 4×4 en arena a 200,12 km/h. Son vehículos y superficies distintos.
- **Dakar:** en el aire, el jugador y los rivales mantienen la velocidad y el ángulo respecto al trazado hasta el contacto, sin tracción de neumáticos. Una prueba de rumbo absoluto desplazaba el vehículo hasta el lado opuesto en una curva y fallaba el ensayo de salida lateral; se descartó. Se fuerza velocidad inicial de 68 m/s en el metro 300 para probar una cresta en los cinco modelos. Sin esa velocidad inicial, en 15 pasadas automáticas sin intervención (cinco modelos × tres etapas, dificultad 6), no hubo despegues. No se han cambiado las crestas.
- **Dunas:** el integrador libre ya separa apoyo y vuelo. En 120 s de gas continuo por modelo tras giro y recolocación, hubo entre 2 y 9 vuelcos según coche; no es una medición de conducción infantil. Sin ajustes en esta revisión.
- **Escuela:** se toma la velocidad al pulsar el freno y no después de decelerar. A 71 km/h se registraba 69,56. Se mantienen los umbrales estrictos de más de 70 km/h y pérdida mayor de 10 km/h. **Aceleración:** en 10 s el Brisa manual sin rivales recorrió 151,2 m en primera y 396,25 m cambiando hasta quinta.
- **Resto de pruebas:** Clásica, Sprint, Duelo, Eliminación, Radares, Rebufo, Acrobacias, Derrape, Contrarreloj, libre y campeonato comparten la base arcade con reglas de objetivo distintas. No se han añadido límites ni cambiado puntuaciones.

Evidencia: `node tests/physics.cjs`, `node tests/offroad.cjs`, `node --experimental-default-type=module tests/<nombre>.mjs` para `events`, `balance`, `disciplines` y `dunes`. Pasan 100 fases, seis licencias, 16 eventos de pista y tres copas. Victorias automáticas sin intervenir / con trazada interior (e impulso en arcade) antes y después: Dakar 5/15 y 11/15, Fórmula 2/6 y 6/6, kart 0/3 y 3/3, urbano 3/9 y 9/9, copa 3/9 y 7/9. No se ha medido la dificultad con niños.

`node tests/offroad-browser.cjs` y `node tests/graphics.cjs` en Chromium 151 de escritorio sobre `/prototype/`: salida y recuperación por gestos offline, perfiles, modelos y reserva 102 → 103 % con impulso. `python3 tools/bundle.py` verifica la huella local. Sin tablet física, paquete Pages ni promoción en esta revisión.

[Pendientes y revisión del Brisa GT en LOCAL](grades/README.md)
