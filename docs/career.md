# Carrera y copas de Apex Rush 3D

En el [menú](menu-3d.png), pulsa **Dakar** o **Fórmula 1**, elige coche y pulsa **Preparar salida**. En Automático el coche acelera y se centra solo. En Manual hay que mantener Gas y girar con el volante. Los dos permiten frenar y usar la palanca de turbo.

## Tres pruebas por copa

- [Dakar · Rally raid](raid.png): Duna Norte es un 4×4 más estable sobre roca y dunas. Zarpa es un buggy más rápido en terreno favorable. La flecha anticipa el giro; la distancia indica cuánto falta para la próxima baliza. Se cuentan al avanzar por la ruta, sin exigir precisión lateral. Arena, dunas, roca y grava alternan cada 300 m.
- [Fórmula 1](formula.png): Vórtice prioriza la recta; Cénit gana agarre en curvas rápidas. Mantén las ruedas en asfalto: los pianos vibran y reducen la adherencia. No hay rampas. Compara los tres parciales en meta.
- Campeonato: serie general que parte de la pista seleccionada. Las tres copas tienen clasificaciones independientes. Cada manga otorga 10, 7, 5, 3, 2 o 1 punto por puesto. **Continuar copa** recupera la siguiente salida, no una carrera a medias. Abandonar exige confirmación.

Son modelos originales de conducción arcade. No se reproducen vehículos licenciados, mapas reales, navegación libre de raid, estrategias de neumáticos ni paradas en boxes.

## Avanzar a tu ritmo

Carrera reparte 100 objetivos en diez temporadas sobre 24 trazados. Primero basta llegar; después se piden adelantamientos, tiempos, derrapes y combinaciones. Cada dos fallos se suaviza el reto hasta tres veces, sin cambiar el orden de llegada. En [meta](stage.png) puedes repetir o pasar a la siguiente fase si has cumplido el objetivo. Escuela ofrece seis licencias.

También puedes elegir Clásica (dos vueltas), Sprint, Contrarreloj, Rey del derrape, Radares, Acrobacias, Eliminación, Duelo, Aceleración (en Manual, pulsa +Marcha o E), Rebufo, Campeonato o Conducción libre. Carrera rápida no bloquea pistas ni coches.

El taller tiene diez mejoras de tres niveles y ocho opciones estéticas. Las monedas y XP no se compran ni sustituyen los puntos educativos. El progreso se guarda en `apex-3d-progress` en el navegador local. No se sincroniza entre dispositivos. Borrar los datos del sitio elimina esa partida.

## Evidencia local · d41c20b9d74a517a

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
