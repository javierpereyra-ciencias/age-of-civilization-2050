# Documentación técnica

## Arquitectura

El juego usa JavaScript modular, Three.js y WebGL 2 para la escena y HTML/CSS para los mandos. El minimapa se dibuja en Canvas 2D y el audio se sintetiza con osciladores y envolventes de Web Audio tras la interacción inicial. No hay backend ni servicios de IA externos.

| Archivo | Responsabilidad |
|---|---|
| world.js | Relieve, límites transitables, cauce y cruces compartidos entre lógica y gráficos |
| terrain.js, biomeGround.js, biomeCanopy.js | Topografía, materiales y vegetación |
| river.js, district.js, industry.js | Agua, puentes, calles, luminarias y efectos industriales |
| archSurface.js, optics.js, probes.js | Superficies PBR, entorno HDR, posprocesado e iluminación difusa local |
| comparar.mjs, cadencia.mjs, paleta.mjs, perfiles.mjs | Capturas, mediciones, contraste con conceptos y validación de perfiles |
| models.js | Quince prototipos de edificios, unidades y recursos, paletas y animaciones articuladas |
| sim.js | Economía, tecnologías, rutas, órdenes, IA, resolución de combate y fin de partida |
| view.js | Cámara, iluminación, sombras, minimapa, selección espacial y partículas |
| main.js, index.html, style.css | Entrada, interfaz, sonido, reloj, ayuda y diagnóstico |
| build.mjs | Compilación con Vite y empaquetado autónomo de fuentes, estilos, módulos y avisos |
| sim.test.js, check.mjs, victory.mjs | Pruebas de reglas y recorridos por navegador |

La partida avanza en pasos de 50 ms, independiente del dibujo. El bucle limita a 200 ms la recuperación por cuadro para evitar que una demora larga bloquee la interfaz. La pestaña oculta se pausa. La introducción usa una trayectoria de cámara en tiempo real que se aproxima a la capital durante ocho segundos y luego orbita suavemente. La simulación empieza al pulsar Iniciar partida.

## Simulación y decisiones

- El plano XZ mide 120 por 120 unidades. X crece hacia el este, Z hacia el sur. El terreno usa una semilla fija. El mapa táctico dibuja las mismas coordenadas y proyecta las cuatro esquinas de la cámara sobre el suelo.
- A* usa una cuadrícula de 121 × 121, ocho vecinos y una cola de prioridad binaria. Se evitan diagonales que cortan esquinas. Los edificios y yacimientos modifican la grilla. Las órdenes grupales reparten destinos y la separación suave reduce la superposición. El bosque es decorativo. Las aeronaves van en línea directa y ajustan su altura al relieve.
- Cada IA revisa su ciudad cada dos segundos. Repone obreros, asigna extracción, construye según población, energía y edificios disponibles, investiga y arma grupos. Reacciona ante unidades cercanas y envía oleadas contra Austral. Ambas usan las mismas reglas de costos, con distintos tiempos de salida.
- La producción admite cinco encargos por edificio. Cada residencia agrega ocho plazas, hasta 64 unidades por ciudad. El metal y el cristal se acreditan durante la extracción, sin viajes a depósitos. Los obreros reparan estructuras consumiendo metal.
- El ciclo de 240 segundos comienza a las 09:00. La solar aporta de 0 a 34 MW, la eólica de 14 a 24, la hidroeléctrica 65 y la nuclear 155. El centro cívico aporta 20. La tasa de producción e investigación se ajusta a la relación oferta/demanda, entre 20 % y 100 %. También afecta la frecuencia de las defensas fijas. Son valores de balance del juego.
- Red inteligente aumenta la generación un 25 % y habilita la central nuclear y Materiales avanzados, que mejora la resistencia de unidades militares. Automatización aumenta la extracción un 60 % y desbloquea drones y Aeronáutica. Esta última permite fabricar helicópteros. El inicial es una unidad de reconocimiento disponible desde el comienzo.
- Al caer el centro cívico, desaparecen las entidades de su facción. La partida finaliza si cae Austral o ambas capitales rivales.

## Gráficos y rendimiento

Los prototipos comparten geometrías y separan articulaciones. Rendimiento, Realista y Cinematográfico limitan el lienzo a unos 0,95, 1,85 y 3,6 millones de píxeles respectivamente. Los intervalos de sombras son 240, 95 y 40 ms. El HUD conserva su resolución. Consultá [Computación gráfica](COMPUTACION_GRAFICA.md) para ver la cadena de renderizado y sus límites.

## Referencias y autoría

La referencia cromática fue la descripción del [Parque Nacional Lago Puelo](https://www.argentina.gob.ar/parquesnacionales/regionpatagonia/parque-nacional-lago-puelo). El diseño de mallas sigue las recomendaciones de [optimización de Three.js](https://threejs.org/manual/pages/optimize-lots-of-objects.html). Para navegación se consultó [la introducción a A* de Red Blob Games](https://www.redblobgames.com/pathfinding/a-star/introduction.html).

El terreno, los modelos, los materiales procedurales y el sonido se generan en código. No se incorporaron archivos de otros videojuegos. Las dependencias distribuidas incluyen Three.js, Lucide y las familias Barlow y Barlow Condensed. Sus avisos se incluyen en LICENCIAS.txt y en el HTML autónomo.

## Diagnóstico

La consola del navegador expone window.render_game_to_text() para obtener estado JSON y window.advanceTime(ms) para avanzar la simulación en pruebas. La segunda función no detiene el reloj normal. Las pruebas de navegador aceleran esperas y utilizan acciones de usuario para construir, producir y seleccionar.
