# Proyecto Austral · Validación del 20 de diciembre de 2026

La etiqueta v0.1-low-poly y main conservan 06ce5b4. El [visor local](comparativa/index.html) ofrece los dos conceptos generados y capturas reales en seis encuadres. Los conceptos están disponibles en Capital y Puente. El menú Original muestra el juego extraído con git show de la etiqueta.

## Medición local

Windows, AMD Ryzen 5 5600G, Chrome 159.0.8154.108 sin ventana con Playwright, WebGL 2. El adaptador informado por ANGLE fue AMD Radeon(TM) Graphics 0x00001638 vía Direct3D 11. Aunque el lanzamiento admite SwiftShader, el contexto medido informó Radeon. Cada fila corresponde a una corrida por método sobre la capital inicial.

| Versión | Mediana / p95 sincronizados a 720p, ms | FPS ventana 720p | FPS ventana 1080p | Lienzo interno en 1080p | p95 entre cuadros en 1080p, ms |
|---|---:|---:|---:|---:|---:|
| Original | 4,50 / 5,80 | 58,32 | 59,94 | 1920 × 1080 | 16,8 |
| Rendimiento | 8,20 / 9,10 | 59,94 | 59,94 | 1299 × 731 | 16,8 |
| Realista | 11,75 / 12,80 | 59,94 | 59,94 | 1813 × 1020 | 16,8 |
| Cinematográfico | 15,40 / 17,60 | 59,94 | 52,12 | 1920 × 1080 | 33,4 |

- **Costo sincronizado.** En 1280 × 720 todos usaron el mismo tamaño interno. Se desactivó el reloj automático y se avanzaron 50 ms simulados por muestra. Se forzó lectura de un píxel para esperar a la GPU. Se descartaron 5 iteraciones y se midieron 30. Incluye simulación, envío, renderizado y sincronización. Invertir la mediana no da los FPS efectivos. [Original](comparativa/base/datos.json), [Rendimiento](comparativa/rendimiento/datos.json), [Realista](comparativa/realista/datos.json) y [Cinematográfico](comparativa/cinematografico/datos.json).
- **Control de iluminación.** [Realista sin campo local](comparativa/sinSondas/datos.json) dio 10,65 / 13,10 ms. La diferencia de medianas de 1,10 ms incluye variabilidad entre ejecuciones. No aísla el costo de reconstruir al colocar un edificio.
- **Cadencia.** Tras 45 cuadros de calentamiento se midieron 180 intervalos de requestAnimationFrame, unos tres segundos a 60 Hz. Los FPS son la cantidad de intervalos dividida por su duración total. El navegador limita la cadencia cerca de 60 Hz. Una muestra breve no establece el máximo de la GPU ni garantiza fluidez en combates grandes. [Intervalos 720p](comparativa/cadencia.json) y [1080p](comparativa/cadencia1080.json).
- Mantuvimos Realista como inicio por el equilibrio entre resolución y cadencia. Cinematográfico mostró intervalos de dos refrescos en Full HD. Faltan pruebas sostenidas con máxima población, consumo, memoria, otros controladores y equipos sin EXT_color_buffer_float.

## Comparación visual

Primero ensayamos luz neutra, después sol y bruma. En la segunda variante se perdía contraste a distancia. Ajustamos la atmósfera y agregamos calles para dar referencias de escala. Luego usamos los conceptos para revisar el paisaje y el vidrio. Las carpetas sondas, campus y valle conservan iteraciones parciales. El [capítulo de iluminación](COMPUTACION_GRAFICA.md) explica los cambios. De noche revisamos las zonas de luz cálida, el contraste de las ventanas y la legibilidad de los vehículos sobre el asfalto. El color de equipo y los minerales aún están estilizados para reconocerlos.

[paleta.mjs](paleta.mjs) reescala cada imagen a 1280 × 720. Entre las filas 140 y 489 toma 16 × 5 rectángulos de 80 × 70, calcula el promedio de cada canal sRGB y promedia 240 diferencias absolutas frente al concepto. Entre la primera versión Realista y la final, el error de la capital pasó de 33,98 a 17,01 y el del puente de 31,85 a 15,85 sobre 255. [Resultados](comparativa/paleta.json). Se usan las mismas zonas y la misma interfaz en ambos renders. Hay cambios de perspectiva en los conceptos. El indicador describe la paleta local, sin medir fidelidad geométrica, realismo físico ni calidad perceptual.

## Reglas y partida

- [7 de 7 pruebas](comparativa/reglas.txt) de producción, investigación, energía, obras, agotamiento, reparación, propiedad, colas, navegación, IA y resultados. Sin diferencias de código en sim.js, world.js y sim.test.js respecto de la etiqueta.
- [Recorrido](comparativa/recorrido.txt) desde el HTML autónomo con construcción de laboratorio, automatización, dron, pausa, cambio gráfico, selección, desplazamiento, cámara, derrota y reinicio. Sin errores de consola ni tráfico externo en ese recorrido.
- [Perfiles](comparativa/perfiles.txt). Se decodificaron 54 capturas y dos pares con conceptos. Se recorrieron dos ciclos de calidad, se ocultó y restauró la interfaz y se alcanzó distancia 15. En introducción, capital, detalle, puente, tarde y noche coinciden los hashes del JSON de diagnóstico, excluido el perfil, entre original, perfiles y control sin sondas. Esta igualdad cubre los valores exportados y redondeados en esos instantes, no todas las variables internas.
- [Victoria original](comparativa/original.txt) y [experimental](comparativa/victoria.txt) produjeron registros idénticos con órdenes sincronizadas. En ensayos previos la estrategia de 13 tanques falló dos veces con reloj libre. El tiempo entre clics permite actuar a la IA. Por eso se controló el reloj en ambas versiones y se probó aparte el [reloj libre con 15 tanques y refuerzos](comparativa/refuerzos.txt), que terminó en victoria. La congelación de tiempo entre órdenes sólo existe en el ejecutor de pruebas.
- Un cliente auxiliar con renderizado por software superó los cinco segundos de espera del clic inicial aunque la partida arrancó. Se repitió con selección automática de GPU y espera de 30 s, sin errores. Ese ensayo queda fuera de las mediciones.

## Cómo repetir

Desde el repositorio con la etiqueta disponible, Chrome y las dependencias de desarrollo del README, en PowerShell. La primera comparación extrae el juego anterior a output/original.html. El ZIP sin historial permite jugar y consultar los informes. Para repetir la extracción hace falta Git con la etiqueta.

~~~powershell
npm.cmd run build
npm.cmd test
foreach ($p in 'base','realista','cinematografico','rendimiento','sinSondas') { node comparar.mjs $p }
node cadencia.mjs
node cadencia.mjs --1080
node paleta.mjs
node perfiles.mjs
node check.mjs
node victory.mjs --base
node victory.mjs
node victory.mjs --libre --refuerzos
git diff --exit-code v0.1-low-poly -- sim.js world.js sim.test.js
~~~

## Misil balístico · 26 de diciembre de 2026

misil.test.js cubre requisitos, armado, daño, tope de la capital, radiación, represalia, pérdida de la central y guardado. `node misil-check.mjs` recorre en Chrome el armado, la cancelación, el lanzamiento, el impacto y la disipación en escritorio, y el lanzamiento táctil en vertical y horizontal.

En el Valle, un mismo plan automático con asalto de 12 blindados se comparó con y sin misil, con tres semillas por nivel:

| Nivel | Sin misil | Con misil |
|---|---|---|
| Normal | 3 de 3, a los 317 a 322 s | 3 de 3, a los 432 a 444 s |
| Difícil | 3 de 3, a los 329 a 511 s | 0 de 3, cae a los 334 a 338 s sin llegar a lanzar |

El plan con misil no ataca hasta el primer impacto. Es una muestra chica y un plan rígido: indica que el misil no acorta la partida, no cuánto rinde en manos de una persona.

### Revisión en Difícil, con minas rivales

La tabla anterior sugería que en Difícil el misil no llega. La causa era el plan: gastaba en el silo y no atacaba hasta el impacto. `misil-balance.mjs` separa los casos. Doce semillas en Difícil, con los valores actuales salvo la última fila:

| Plan | Victorias | Mediana de las victorias | Lanzamiento |
|---|---:|---:|---|
| Esperar al misil para atacar | 4 de 12 | 439 s | 373 a 375 s, en 4 partidas |
| Atacar sin esperar y lanzar cuando está listo | 11 de 12 | 394 s | 365 a 395 s, en 10 partidas |
| Igual, sin lanzarlo | 11 de 12 | 413 s | — |
| Atacar y lanzar, con misil de 300 / 225 y 75 s | 11 de 12 | 373 s | 337 a 343 s, en 11 partidas |

Con ese misil más barato, esperar tampoco mejoró: 3 de 12. Tampoco alcanzó armarlo en 45 s (0 de 3). Un plan que solo se defiende, sin silo, perdió las 6 partidas en cada nivel. Por eso **los valores no cambiaron**: el misil acorta el final en Difícil, no aumenta las victorias y no reemplaza al ejército. En Normal, atacar sin esperar suele ganar antes de tenerlo listo.

Las semillas producen partidas parecidas entre sí, así que las diferencias de pocos segundos no son concluyentes.

## Minas antitanque · 26 de diciembre de 2026

mina.test.js cubre activación por peso, daño, paso libre, descubrimiento, topes, uso rival y guardado. `node mina-check.mjs` prueba la colocación en serie y las minas ocultas en Chrome.

El mismo asalto automático de blindados en Cordillera, nivel Normal, ocho semillas:

| Minas por rival | Victorias | Duración de las victorias |
|---|---:|---:|
| Sin minas | 5 de 8 | 248 a 260 s |
| Reserva de 4 en toda la partida (elegida) | 5 de 8 | 332 a 531 s |
| Reserva de 6 | 3 de 8 | 332 s |
| Hasta 3 a la vez, con reposición cada 30 s | 2 de 8 | 460 a 530 s |

Con reserva de 4, cada rival tiene como máximo 3 a la vez. El plan no usa exploradores ni otras tropas.

En el Valle, el plan con defensas y sin misil ganó 3 de 3 en ambos niveles, con minas rivales: de 317 a 355 s en Normal (antes 317 a 322) y de 546 a 570 s en Difícil (antes 329 a 511). La comparación con misil es anterior a las minas y no se repitió.

## Descontaminación · 26 de diciembre de 2026

limpieza.test.js cubre duración, desgaste, trabajo en grupo, muerte, retirada, zonas superpuestas, reparación posterior y guardado. `node limpieza-check.mjs` prueba la orden y el avance en Chrome, en escritorio y con toque en vertical.

Medición en la simulación, con ingenieros sanos que parten a 2 del borde:

| Ingenieros | Zona de un misil (120 s) | Zona de una central (90 s) |
|---:|---|---|
| 1 | 41 s, le queda 41 % de vida | 32 s, le queda 56 % |
| 2 | 25 s, les queda 64 % | 20 s, les queda 73 % |
| 3 | 19 s, les queda 74 % | 15 s, les queda 80 % |

No se midió su efecto en partidas completas.

## Nube con viento · 26 de diciembre de 2026

nube.test.js cubre rumbo, velocidad, giro gradual, pronóstico, zonas liberadas y alcanzadas, limpieza en movimiento y guardado. misil-check.mjs comprueba en Chrome el texto del viento y el avance de la nube.

En 60 partidas simuladas, la zona de un misil recorrió de 8,7 a 16,7 en 2 minutos, con mediana de 15. El lugar final se apartó del pronóstico 7,5 de mediana y 11,8 como máximo. El asalto con misil en Difícil mantuvo 11 victorias de 12.

## Paracaidistas · 26 de diciembre de 2026

El plan automático de misil-balance.mjs, sin misil, se jugó en el Valle con y sin saltos, seis semillas por nivel. Construye varias torres y asalta con doce unidades.

| Nivel | Plan | Victorias sin saltos | Victorias con saltos | Aviones derribados | Paracaidistas caídos |
|---|---|---:|---:|---:|---:|
| Normal | Asalta | 6 de 6 | 6 de 6 | no llegó ninguno | no llegó ninguno |
| Difícil | Asalta | 6 de 6 | 6 de 6 | 13 de 13 | 35 de 35 |
| Normal | Solo defiende | 0 de 6 | 0 de 6 | 7 de 7 | 6 de 14 |
| Difícil | Solo defiende | 0 de 6 | 0 de 6 | 6 de 6 | 12 de 18 |

- En Normal el plan gana antes del primer salto (5 min 30 s), así que ese renglón no mide a los paracaidistas.
- Quien solo defiende en Normal pierde antes en cinco de seis semillas: a los 528–597 s en vez de 577–800 s.
- La primera versión no tenía límite de cohetes y tres soldados sin respuesta destruían una ciudad entera. De ahí salieron los 8 cohetes y la primera salida a los 330 s en Normal. Con 300 s, el plan de Cordillera de cordillera.test.js, que gana 11 s después de perder su propia capital, pasaba a perder.
- Dos partidas de prueba sin jugador, sobre oleadas por tierra y reconstrucción, desactivan los saltos: un paracaidista volteaba la última fuente de energía.

paracaidas.test.js cubre recorrido, puntos fuera de alcance, prioridad y daño antiaéreo, derribo, requisitos, RPG, repliegue y guardado. paracaidas-check.mjs lo recorre en Chrome.

## Recursos y licencias

Se cotejaron los textos LICENSE instalados con [LICENCIAS.txt](LICENCIAS.txt). Three.js usa MIT, Lucide ISC con avisos MIT de Feather y Barlow y Barlow Condensed SIL OFL 1.1. Los avisos se distribuyen también dentro de Jugar.html. Las mallas, panorámicas, texturas y efectos nuevos se construyen por código. Los dos conceptos generados para este proyecto sólo se distribuyen como referencias en el visor. No se incorporaron recursos de Afterlight ni de otros videojuegos. No se instalaron herramientas adicionales en esta etapa.

## Actualización de combate e infantería

Los resultados anteriores corresponden a la etapa gráfica. En esta versión cambió sim.js. Para reproducir los cinco escenarios actuales ejecutá node balance.mjs. El reloj avanza a 20 pasos por segundo y el programa da órdenes mediante la API del juego. Se usan los mismos planes antes y después. La duración se expresa en segundos simulados, redondeados a una décima.

| Plan de Austral | Antes | Con infantería | Resultado en ambas |
|---|---:|---:|---|
| Sin órdenes | 252,3 | 300,2 | Derrota |
| Solo una torre | 290,7 | 316,1 | Derrota |
| Ataque inicial sin producir | 211,8 | 229,6 | Derrota |
| Expansión y ataque desde 44 s | 288,5 | 371,6 | Derrota |
| Expansión y ataque desde 172 s | 236,6 | 232,3 | Victoria |

Sin intervención, las dos primeras salidas rivales ocurren a los 115,2 y 185,5 s. Cada grupo lleva un blindado y un soldado. La primera alerta llega a los 131 s. Con el nuevo reparto hay más margen inicial. La IA sigue reglas y los tiempos de salida son previsibles. Estas pruebas deterministas no estiman una tasa de victoria humana.

- npm test pasó 11 pruebas. Incluye capacidad, salud, población, pérdida de pasajeros, daño efectivo e investigación rival.
- node tropas-check.mjs pasó en Chrome offline. Verifica barras, selección, embarque, viaje, desembarque y dos etapas de armamento. Capturas en output/tropas.
- node check.mjs, node radio-check.mjs y node audio-check.mjs pasaron. No se midió el rendimiento gráfico de esta etapa.
- node victory.mjs usa ahora 15 blindados y refuerzos, con victoria comprobada. El plan histórico de 13 blindados sin refuerzos destruyó la primera capital pero no la segunda en el plazo de la prueba. Se conserva con --historico y la aserción de victoria falla para ese plan. Con 13 tampoco alcanzó reponer bajas solo después de tomar la primera capital. Las pruebas de comparación --base, --anterior y --combate conservan el plan histórico salvo que se indique --refuerzos.
