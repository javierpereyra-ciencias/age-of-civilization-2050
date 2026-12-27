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

## Dificultad

`levels` en sim.js reúne los valores de cada nivel y `g.setLevel()` lo elige antes del primer paso. Solo la IA rival los lee, en `manage()`. `node balance.mjs dificil` mide un nivel con las seis estrategias.

Los morteros rivales siguen `mortars:[desde, intervalo, máximo]`. Van aparte del cupo del ejército y del tamaño de la oleada: al ocupar el lugar de un blindado, debilitaban a los rivales.

## Reacciones de la IA

En sim.js, `review()` sigue la oleada en curso (`team.raid`) y decide el repliegue, `weakSpot()` elige el blanco tras un rechazo (`team.repelled`) y `seize()` detecta la caída del ejército de Austral respecto de su máximo reciente (`team.seen`). `team.fell` marca cuándo cayó la capital. Todo se guarda con la partida.

La luz del día en view.js depende solo de la hora. `g.day` sigue siendo la generación solar, que termina a las 18: cambiar el aspecto no altera el balance.

## Seguridad

build.mjs agrega una política CSP: solo se ejecuta el código cuyo SHA-256 coincide y se bloquea toda conexión externa. `clean()` en main.js descarta partidas guardadas con marcas HTML o claves de prototipo. seguridad-check.mjs lo prueba con guardados manipulados sobre `publicar/`.

## Partidas guardadas

`g.save()` copia equipos, entidades y el estado interno de sim.js (clima, semilla, IA, revisión de la grilla). `g.load()` lo aplica sobre una partida recién creada y devuelve false sin modificarla si la versión, el mapa o los datos no sirven. La grilla no se guarda: se rehace a partir de los edificios y los puentes en pie. main.js guarda el resultado como texto en localStorage, con la clave `austral-partida-` y el mapa, junto con la cámara y los grupos. Todo dato nuevo de una entidad o equipo se guarda solo si es JSON simple. Las variables nuevas de createGame hay que sumarlas a `inner`. Si un cambio de reglas vuelve incompatibles las partidas anteriores, subir `saveVersion`.

## Simulación y decisiones

- El plano XZ mide 120 por 120 unidades. X crece hacia el este, Z hacia el sur. El terreno usa una semilla fija. El mapa táctico dibuja las mismas coordenadas y proyecta las cuatro esquinas de la cámara sobre el suelo.
- A* usa una cuadrícula de 121 × 121, ocho vecinos y una cola de prioridad binaria. Se evitan diagonales que cortan esquinas. Los edificios y yacimientos modifican la grilla. Las órdenes grupales reparten destinos y la separación suave reduce la superposición. El bosque es decorativo. Las aeronaves van en línea directa y ajustan su altura al relieve.
- Cada IA revisa su ciudad cada dos segundos. Repone obreros, asigna extracción, construye según población, energía y edificios disponibles, investiga y arma grupos. Reacciona ante unidades cercanas y envía oleadas contra Austral. Ambas usan las mismas reglas de costos, con distintos tiempos de salida.
- La producción admite cinco encargos por edificio. Cada ciudad admite `maxUnits` unidades (64), sin depender de los edificios. `barracks` forma infantería a 1,5 veces la velocidad del centro. Las partidas viejas convierten `house` en `barracks` al cargar. El metal y el cristal se acreditan durante la extracción, sin viajes a depósitos. Los obreros reparan estructuras consumiendo metal.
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

### Audio espacial
weapons, en audio.js, asigna a cada arma una muestra y un volumen. audio-check.mjs exige que las ocho se distingan por espectro y se oigan por encima de 700 Hz, porque un parlante de celular casi no da graves.

En audio.js se sintetizan muestras mono reutilizables. Cada fuente pasa por un filtro pasabajos, un PannerNode HRTF y una ganancia dependiente de la distancia. El oído virtual gira con la cámara y se acerca al punto de mira para mejorar la separación estéreo. Las alertas de interfaz se mantienen centradas. La mezcla final usa compresión dinámica.

Se actualizan posiciones a un máximo de 20 Hz. Se eligen los ocho ambientes o motores más cercanos y se admiten hasta 18 efectos breves simultáneos. El río se aproxima por un punto sobre su eje a la altura del foco. El motor del blindado responde a la orden de marcha o ataque. La síntesis es ilustrativa.

Ejecutá node audio-check.mjs para medir en Chrome los dos canales, el giro, el zoom, el silencio, la pausa, el viento, la producción y la reverberación. npm run check comprueba además los controles en Jugar.html después de npm run build.

El viento estéreo se filtra según la oscilación de la generación eólica y ráfagas adicionales. Se atenúa entre edificios y aumenta en altura. El valor de luz diurna selecciona aves o grillos en posiciones aleatorias. La fábrica alterna entre reposo y prensa según su cola de producción. Los edificios en obra quedan fuera de la mezcla industrial.

Las fuentes posicionales comparten dos convoluciones con impulsos sintéticos de 0,34 y 1,25 s. La cantidad de edificios próximos refuerza la respuesta corta. La altura en cinco puntos alrededor del foco refuerza la larga. El río agrega una fracción de ambas. Es una aproximación artística sin trazado de rayos acústicos. El viento difuso y la interfaz quedan fuera de la reverberación.

### Locuciones
Las 34 frases originales se generaron con tres voces ficticias de Sound. La frase 35, «defiendan», es provisoria: se sintetizó con Microsoft Raul (es-MX) y conviene regrabarla con acento argentino. voces.wav contiene las tomas recortadas en PCM mono de 16 kHz y voces.json sus posiciones y duraciones en segundos. Vite integra el banco en el HTML mediante ?inline. Esto agrega unos 1,81 MB al script y supera el umbral de advertencia de tamaño del empaquetador. El juego no necesita un servicio de síntesis ni voces instaladas en Windows.

radio.js usa un canal con filtros de 290 a 3650 Hz, compresión y ráfagas breves de estática. audio.js atenúa el mapa durante cada intervención. La radio prioriza el resultado de partida y las alertas de ataque sobre las órdenes y confirmaciones. Mientras el canal está ocupado, conserva una sola respuesta u orden pendiente, que vence a los 2,2 segundos. Una urgencia puede interrumpir un mensaje rutinario. Pausar o silenciar vacía la cola. El identificador del atacante permite asociar las respuestas de los defensores con disparos reales. La prueba dialogo-check.mjs verifica la secuencia central y piloto en Chrome offline. Las notificaciones escritas se mantienen. Ejecutar node radio-check.mjs tras npm run build.

## Mineros, lanchas y combate
La IA recluta infantería, investiga armamento y reserva soldados para las oleadas. Un minero propio libre elige yacimiento en seekOre: uno en cristal cada tres en metal. Si se agota el recurso, pasa al otro. Solo el jugador utiliza lanchas, y solo en el Delta. La lancha reserva plazas con la orden de embarque. Los pasajeros pasan a cargo y salen del mapa hasta que una búsqueda de casillas adyacentes transitables encuentra lugar para todo el grupo. Las partidas guardadas con camiones se convierten al cargar (retire en sim.js): cada camión pasa a minero y su tropa baja al lado. Materiales avanzados mejora vehículos y excluye infantería. attackPower calcula el daño base con el nivel de armas de la facción. La bonificación de los blindados contra edificios se aplica después.

El panel distingue salud y progreso. Las barras en pantalla reutilizan elementos por entidad y se apilan cuando coinciden. Las voces de soldados y lanchas reutilizan respuestas argentinas de tierra. Los disparos de infantería usan muestras procedurales propias.

## Morteros y caídos

En sim.js, `e.setup` va de 0 a 1 mientras el artillero despliega y vuelve a 0 al caminar. `round()` agrega el proyectil a `g.shells`, `lead()` adelanta la puntería sobre el camino del blanco y `land()` reparte el daño al caer. Los proyectiles en vuelo se guardan con la partida.

mortar.js dibuja proyectil, estela y explosión en un solo lote de puntos. rounds.js dibuja el tiro directo con el mismo tipo de lote: obús sólido con estela para el blindado, trazadoras cortas para el resto, bocanada gris de la antiaérea en el aire, fogonazo e impacto. El daño se aplica al disparar; el vuelo dura menos de 0,3 s. fallen.js conserva hasta 16 caídos durante 7,5 segundos: se desploman por disparos y salen despedidos por explosiones, más lejos y más alto según `from.blast`. Ninguno de los dos interviene en la simulación.

## Minas

`mineRules` en sim.js reúne los valores y `checkMines()` las activa. No entran en la grilla de caminos ni en la búsqueda automática de blancos. `hidden()` indica si una mina rival sigue sin descubrir: la vista no la dibuja, no le pone sombra, no despeja vegetación y no la ofrece al clic ni en el minimapa. `mines` en `levels` fija cuántas puede tener cada rival a la vez y en toda la partida; `team.laid` cuenta las ya usadas.

## Paracaidistas

`airborne` en sim.js reúne los valores y `drops` en `levels` fija primer salto, intervalo y cantidad. `airdrop()` crea el avión (`plane`) con los puntos que elige `landings()`: prueba 48 posiciones por edificio y prefiere las que ninguna defensa con energía alcanza. `fly()` recorre los puntos y suelta un `para` en cada uno; `fall` son los segundos que le faltan para tocar tierra. `aloft()` es la única consulta de «está en el aire»: la usan la antiaérea, el mortero y el RPG. `suits()` decide qué blancos acepta cada arma: con `flak`, la torre solo admite lo que vuela y a los `para`. Por eso `guards()` no la cuenta como defensa contra un ataque por tierra. La vista gira el afuste (`afuste`) y eleva los cañones (`canones`) hacia el último blanco. `edge()` reúne las ventajas de cada arma según el blanco. El RPG no aprovecha la fragilidad de las fuentes de energía. Sin `rockets`, `withdraw()` los devuelve a su ciudad.

Las unidades con `raid` no ocupan plazas ni entran en el ejército que administra `manage()`. El avión y los que caen quedan fuera de la separación entre unidades. Todo se guarda con la partida.

## Misil y radiación

`strikeRules` y `fallout` en sim.js reúnen los valores del impacto y la radiación. El silo encola `missile`, que no ocupa plazas ni crea una entidad: al terminar deja `armed` en el silo. `g.launch(id,x,z)` agrega el vuelo a `g.missiles` y marca `wrath` en los rivales con energía. `detonate()` aplica el daño y suma una zona a `g.zones`. `hot()` es la única consulta de zona contaminada: la usan las obras, las órdenes y los oficios libres. Dos zonas superpuestas no duplican la dosis.

`g.save()` incluye misiles y zonas. La versión de guardado no cambia: las partidas anteriores se cargan sin ellos.

`g.weather.heading` es el rumbo del viento en radianes (0 al este, crece hacia el sur). Oscila alrededor de `turn`, que sale de la semilla sin consumir el azar del cielo. `g.blow(segundos)` devuelve el desplazamiento con el viento actual: `irradiate()` lo aplica a cada zona y la vista lo usa para la flecha y el minimapa. La lluvia se inclina con el mismo rumbo.

`cleanup` reúne los valores de la descontaminación. `order()` da la tarea `clean` a los ingenieros cuando el destino está en `hot()` y guarda el punto marcado en `site`. `clean()` busca un puesto libre dentro de la zona, cerca del borde, y adelanta `zone.until`.

missile.js dibuja el cohete, el hongo, el chorro de limpieza, las zonas y los círculos de puntería. Usa un único lote de partículas y no participa en la simulación ni en pick().

## Neblina

`g.weather.hail` va de 0 a 1 y sale del tramo del cielo y de `phase`, sin consumir azar. storm.js dibuja el rayo (una cinta) y las piedras (un lote de puntos). groundMarks.js lleva `flood` y `ice`, y biomeGround.js los convierte en charcos y granos de hielo.

`g.weather.fog` va de 0 a 1 y depende solo de la hora y de `phase`, la paridad de la semilla. No usa el azar del clima, así que no altera la secuencia de lluvia y viento. `reach(tipo,fog)` da el alcance vigente para la simulación y para el círculo de la vista. `concealed()` suma la distancia `fogRules.sight`. `manage()` achica el radio de vigilancia rival, salvo que la ciudad haya recibido un impacto en los últimos 3 s. La vista usa la niebla de la escena, sin partículas.

## Cortinas de humo

`clouds` guarda las cortinas y los restos humeantes (`ember`). `cover()` da el radio que tapan en cada momento y `veil(a,b)` indica si el segmento entre dos entidades los cruza. La puntería usa `veil()` en todos los equipos. `concealed(e)` responde si Austral no ve a una tropa rival, y la vista la usa para no dibujarla, no elegirla y no marcarla en el minimapa. smoke.js solo dibuja. `review()` lanza hasta dos cortinas por repliegue. Se guardan con la partida; las copias anteriores se cargan sin cortinas.

## Nitidez adaptable

`pace()` en view.js mide los cuadros reales. Si más del 16 % del tiempo se va en cuadros lentos durante dos ventanas de 0,7 s, baja la resolución un escalón (1, 0,86, 0,74, 0,64) y prueba subirla más tarde. La interfaz no pierde definición. fps.mjs mide calma y batalla.

## Restos en llamas
El evento destroy incluye tipo, orientación y tiempo de la baja. view.js entrega el evento y el reloj de escena a wrecks.js. Cada vehículo destruido pasa a una representación visual con material quemado. Los helicópteros caen durante 0,85 s y los drones durante 0,58 s. Un único conjunto de partículas genera el destello, las chispas, las llamas y el humo. `blasts` en sim.js fija la fuerza de mortero, RPG, mina y misil, y viaja en `from.blast`. Con ella, `launch()` calcula la parábola, el giro y el punto de caída de blindados y camiones, según el peso de `flyers`. Es solo visual: la baja ya ocurrió. Desde que tocan el suelo, el fuego se extingue en 5,7 s, el crepitar en 6,8 s, el humo pasa de negro a gris entre 6,6 y 9,4 s y los restos desaparecen a los 14 s o antes si se superan 12 simultáneos. Las tres fuentes de fuego más cercanas siguen la cámara. El audio admite hasta 22 efectos breves al incluir explosiones frente a los 18 habituales.
