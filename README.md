# Age of Civilization: 2050

## Empezar a jugar

La música de presentación está activada por defecto. Usá **Silenciar música** arriba a la derecha para apagarla. La elección se conserva al cambiar de escenario en esa pestaña. Si el navegador exige interacción, la melodía empieza con un clic en la portada, una tecla o el botón **Iniciar partida**. En este último caso suena unos segundos a volumen reducido. Al entrar en combate quedan los efectos y la radio, con su propio control de sonido.

Abrí **Jugar.html** con doble clic en Chrome o Edge de escritorio, con WebGL 2 y aceleración gráfica. Incluye el juego, las fuentes y las licencias. Funciona sin instalar Node, iniciar un servidor o conectarse a internet. Se juega con teclado y mouse o con los dedos. La cámara inicial recorre el escenario elegido mientras elegís si iniciar o consultar la ayuda.

Esta edición experimental inicia en **Realista**. Pulsá **P** y hacé clic en **Gráficos** para alternar entre Realista, Cinematográfico y Rendimiento. Volvé a pulsar P para jugar. Para una GPU integrada empezá con 1280 × 720. El sonido se activa al iniciar y podés silenciarlo con el parlante.

Abrí [el comparador local](comparativa/index.html) para contrastar las imágenes conceptuales con el juego o elegir Original y Realista en los desplegables. Consultá [Computación gráfica](COMPUTACION_GRAFICA.md) para estudiar el motor. El ZIP histórico Age-of-Civilization-2050.zip del repositorio pertenece a la primera etapa.

## Celular y tablet

La pantalla se adapta a tablet y a celular, vertical u horizontal. En horizontal se ve más mapa. Hay dos maneras de abrirlo:

- **Por wifi.** En la computadora ejecutá `npm run compartir` y abrí en el celular la dirección que muestra. Ambos tienen que estar en la misma red. Si Windows pregunta, permití el acceso en redes privadas.
- **En internet.** Subí `Jugar.html` a cualquier alojamiento de páginas y abrí el enlace.

| Gesto | Acción |
|---|---|
| Tocar | Elegir. Con unidades elegidas, mover, atacar, extraer o reparar |
| Arrastrar un dedo | Recorrer el mapa |
| Dos dedos | Acercar, alejar y girar |
| Mantener apretado | Dar la orden sin cambiar la selección |
| Botón Varias y arrastrar | Rodear un grupo |

En pantallas táctiles el juego empieza en Rendimiento. Podés cambiarlo desde la pausa.

## Escenarios y rutas de ataque

En la portada podés elegir **01 Valle Patagónico** (120 × 120), **02 Paso Cordillerano** o **03 Delta del Paraná** (ambos de 160 × 160). Tras ganar el Valle o el Paso, **Siguiente nivel** abre la presentación del siguiente escenario. Cada partida comienza con su propia base y recursos.

En Cordillera y el Delta, seleccioná tropas terrestres o un camión. Pulsá **Ruta** o **J** para alternar entre Auto, Norte, Centro y Sur. El círculo amarillo del minimapa marca el puente elegido. Hacé clic en la otra orilla o en un enemigo para dar la orden. La preferencia se mantiene hasta que la cambies. Podés mandar un grupo por el norte y después elegir el sur para otro grupo sin desviar al primero. Los helicópteros vuelan directo. La IA también puede cambiar de puente entre oleadas.

### Delta del Paraná

1. Pulsá **K** o **Lanchas** sobre el minimapa para ir a la lancha inicial. En la orilla esperan dos soldados y dos artilleros. Elegí **Embarcar** y esperá a ver **4/4**. También podés elegir infantes y hacer clic sobre la lancha junto a la costa.
2. Marcá con el izquierdo el suelo de una isla o de la otra orilla. Para dar una orden a distancia usá el derecho sobre el minimapa. La lancha busca un punto de atraque, puede pasar bajo los puentes y transporta hasta cuatro infantes. Si se hunde, se pierde la tropa a bordo.
3. Al llegar, pulsá **U** o **Desembarcar**. Los soldados quedan seleccionados. Para volver a embarcar, acercalos a la costa y elegí la lancha otra vez. **K** alterna entre lanchas. Si no queda ninguna, pide una nueva, al igual que el botón de compra del centro cívico. Cada una cuesta 90 de metal, 10 de cristal y una plaza.
4. Para destruir uno de los tres puentes, seleccioná tropas armadas y hacé clic en la calzada. **Las unidades terrestres que estén cruzando caen con el puente.** Una cruz naranja indica el corte permanente. Para cruzar sin atacar, marcá terreno al otro lado. Si caen los tres, usá lanchas o aviación. Los rivales aún pueden atacar por aire.

## Objetivo de los tres escenarios

Dirigís Austral, la ciudad turquesa. Carmín e Índigo se expanden al otro lado del río. Para ganar, eliminá los dos centros cívicos rivales. Austral puede seguir peleando si cae su capital. El mapa está visible desde el inicio y la partida se juega en una sesión. Recargar o elegir Nueva partida reinicia el escenario.

**Si cae tu centro cívico**, necesitás al menos un ingeniero vivo y una fuente de energía terminada. Una solar cuenta aun de noche. Pulsá **Sin capital · Reconstruir gratis** o elegí un ingeniero con **G** y pulsá **Reconstruir**. Marcá terreno libre lejos del fuego. La obra requiere 18 segundos de trabajo y no consume metal ni cristal. Defendé al ingeniero y la fuente hasta que se complete. Si se destruye la obra, podés volver a intentarlo mientras cumplas esas dos condiciones. Si falta alguna antes de completar el centro, perdés y la pantalla explica el motivo. La regla de recuperación se aplica solo a Austral.

1. Tus tres mineros ya extraen metal y cristal. Encargá dos más en el centro cívico. Seleccionalos al salir y hacé clic derecho en un yacimiento.
2. Con **B** elegís al arquitecto y con **G** al ingeniero, que arma torres y torretas. Seleccioná un edificio y buscá un terreno donde su silueta se vea verde. Hacé clic para iniciar la obra. Si recibe otra orden, la construcción se interrumpe. Podés reanudarla con clic derecho o sumar varios especialistas a la misma obra.
3. Expandí la población con residencias y protegé el acceso a la ciudad. Revisá el rayo de la barra superior. El primer número es el consumo y el segundo, la generación. Cada día dura cuatro minutos. Reservá energía para la noche.
4. Construí un laboratorio para mejorar el suministro, automatizar la extracción o investigar armamento. Pasá el puntero por los botones para conocer costos, duración y requisitos.
5. Hacé clic izquierdo sobre una unidad y otro en el suelo para moverla. Para formar un grupo, mantené apretado el izquierdo y arrastrá un marco sobre tus unidades. El número indica cuántas seleccionás. Soltá y hacé clic en el destino. El grupo sigue seleccionado para la próxima orden. Con Esc lo deseleccionás.
6. Seleccioná tus tropas y hacé clic izquierdo o derecho sobre una unidad o edificio rival para atacar. Para consultar los datos de un rival, deseleccioná antes con Esc. Las unidades terrestres buscan los puentes, las aéreas cruzan directamente. En reposo las unidades militares responden automáticamente a amenazas cercanas.

## Defensa automática

Pulsá **G**, elegí la defensa y hacé clic en terreno libre. El círculo de alcance aparece al colocar o seleccionar una defensa. El color rojo durante la colocación indica un lugar no disponible.

| Defensa | Metal | Cristal | Tiempo base | Consumo | Vida | Alcance | Daño por ráfaga |
|---|---:|---:|---:|---:|---:|---:|---:|
| Torreta automática | 75 | 10 | 6 s | 5 MW | 310 | 8 | 12 en 3 tiros |
| Torre de defensa | 125 | 25 | 9 s | 9 MW | 550 | 13 | 27 en 2 tiros |

La torreta cubre accesos cercanos y la torre protege una zona más amplia. Ambas aprovechan las mejoras de armamento y dejan de disparar durante un apagón.

## Mineros, arquitectos e ingenieros

| Oficio | Tecla | Qué hace |
|---|---|---|
| Minero (55 de metal) | N | Extrae metal y cristal. Es quien paga todo lo demás |
| Arquitecto (70 de metal) | B | Levanta edificios y repara estructuras a martillazos |
| Ingeniero (80 de metal) | G | Reconstruye la capital, construye torres y torretas. En la fábrica arma blindados, camiones, drones y helicópteros. También repara vehículos |

- **Reparar lleva tiempo.** Cada martillazo devuelve 9 puntos de vida y cuesta metal. Recuperar media capital lleva algo más de un minuto. Nadie repara bajo fuego: la estructura tiene que pasar 15 segundos sin impactos.
- **Sin ingeniero no hay vehículos.** El pedido espera hasta que haya uno en la fábrica. Con dos o tres, se arma más rápido.
- Los especialistas libres buscan trabajo solos. Si los mandás a un lugar o los detenés, se quedan ahí hasta la próxima orden.
- Los rivales siguen las mismas reglas, pero no reparan sus fuentes de energía ni trabajan durante un apagón.

## Clima

El cielo cambia cada 55 segundos entre despejado, nublado, viento, lluvia y tormenta, y se combina con el ciclo de día, atardecer y noche. La secuencia varía en cada partida. El reloj muestra el momento del día y el clima.

- Las nubes reducen hasta un 60 % la energía solar.
- El viento fuerte lleva cada parque eólico hasta unos 35 MW.
- La lluvia frena hasta un 15 % a las unidades terrestres.

## Cortar la energía

No hace falta superar en fuerza a un rival para anularlo. La barra superior muestra cuántas fuentes de energía le quedan a cada ciudad y el minimapa las marca con un centro amarillo.

- Las fuentes son frágiles: reciben el triple de daño. Al perder una, el rival tarda al menos 90 segundos en empezar otra.
- Si destruís todas, incluidas las que estén en obra, la ciudad queda en **apagón permanente**. Se detienen su fábrica, su laboratorio y sus torres, no construye más, no lanza oleadas nuevas y sus vehículos recargan a la mitad. Su capital recibe el triple de daño.
- El centro cívico conserva un generador mínimo: todavía forma mineros, especialistas y soldados, aunque muy despacio. Para ganar seguís teniendo que destruirlo.
- Austral sigue las mismas reglas con una diferencia: vos sí podés salir del apagón construyendo una fuente.

## Elegir qué atacar

Todo se hace con el **clic izquierdo**:

1. Clic en una unidad tuya, o un marco para varias. **M** elige todo el ejército.
2. Clic en lo que querés destruir: una unidad o un edificio, como la eólica. El puntero avisa antes: «Atacar: Parque eólico · Carmín».

Las tropas van a ese blanco y no cambian por los defensores. Un círculo rojo lo marca. Con **X** aparece la lista de objetivos por ciudad; el rayo ⚡ señala las fuentes de energía.

## Reclutar para el ataque

Pulsá **R** o el cohete de la derecha para abrir **Personal de guerra** desde cualquier lugar del mapa.

1. Elegí con **Pedir de a** si cada clic encarga 1, 3 o 5 unidades.
2. Hacé clic en la unidad. Soldados y artilleros salen del centro cívico. Blindados, transportes, drones y helicópteros salen de la fábrica y necesitan un ingeniero.
3. Mirá el texto debajo de cada botón. En verde dice para cuántas alcanza. En rojo marca lo que falta: metal, cristal, plazas, fábrica o investigación. En amarillo, el pedido entra pero espera, por ejemplo por falta de ingeniero. Pasá el puntero para ver cómo resolver cada faltante.

El **artillero** (75 de metal y 10 de cristal) dispara lento y desde lejos: 26 de daño a 9,5 de alcance, y un 40 % más contra edificios. Tiene poca vida, así que conviene llevar soldados o blindados adelante. Cada edificio admite hasta cinco pedidos en cola.

## Infantería y transporte

Reclutá soldados en el centro cívico (45 de metal cada uno) y encargá un camión en la fábrica (90 de metal y 5 de cristal). Seleccioná hasta cuatro soldados y hacé clic derecho sobre el camión propio. Esperá a que aparezcan sus cuatro plazas ocupadas antes de moverlo si querés llevar el grupo completo. Los pasajeros conservan sus puntos de vida y ocupan población. No disparan desde el camión y se pierden si lo destruyen. Un ingeniero puede reparar el vehículo.

Con el camión seleccionado, hacé clic derecho en el destino y, al llegar, pulsá **U**. Los soldados bajan en terreno libre y quedan seleccionados. Si no hay espacio, mové el vehículo y volvé a intentar.

En el laboratorio, **Armamento I** mejora el daño un 20 % y **Armamento II** eleva el beneficio total al 40 %. Se aplican a soldados, vehículos armados, aeronaves y torres, incluidos los existentes. Un soldado pasa de 8 a 9,6 y luego a 11,2 de daño por ráfaga.

Las barras sobre las unidades y edificios muestran vida en el color de cada equipo. El contorno blanco indica selección. El dorado advierte que queda un 25 % de vida o menos en un objetivo sin seleccionar. El panel inferior muestra los puntos de vida (PV) y, por separado, el progreso de la obra o la producción en azul.

## Controles

| Entrada | Acción |
|---|---|
| Clic izquierdo / arrastre | Seleccionar una unidad o un grupo. Otro clic izquierdo ordena el traslado en suelo libre o el ataque sobre un rival |
| Mayús + selección | Sumar unidades propias |
| Clic derecho corto | Mover, atacar, recolectar, construir o reparar según el destino |
| Mantener el derecho y arrastrar | Desplazar la cámara sin cambiar la selección ni dar órdenes |
| Clic izquierdo o derecho en el minimapa | Centrar la vista o dar una orden |
| WASD o flechas | Desplazar la cámara |
| Q y E o arrastre con el botón central | Girar |
| Rueda sobre el terreno | Acercar o alejar |
| Espacio / M | Centro cívico / ejército |
| B / G / N | Recorrer arquitectos / ingenieros / mineros |
| R / X | Reclutar / lista de objetivos |
| I / T / U | Seleccionar infantería a pie / recorrer camiones / desembarcar |
| K | Alternar lanchas en el Delta o comprar si no quedan |
| L | Alternar todas las barras de vida o solo selección y daños |
| Ctrl + 1 a 9 / 1 a 9 | Guardar o recuperar un grupo |
| Esc | Cancelar colocación, deseleccionar o cerrar panel |
| H / P / F | Ayuda / pausa / pantalla completa |
| V | Ocultar o recuperar la interfaz para inspección visual |

## Desarrollo

Para trabajar con el código usé Node 24 y npm. Desde PowerShell en esta carpeta ejecutá los comandos que correspondan.

~~~powershell
npm.cmd ci
npm.cmd run dev
npm.cmd test
node delta-check.mjs
node recuperacion-check.mjs
node dialogo-check.mjs
npm.cmd run build
npm.cmd run check
npm.cmd run victory
~~~

El servidor de desarrollo muestra la dirección en la terminal. Usá otra terminal para las pruebas o detenelo con Ctrl+C. La compilación genera Jugar.html y una versión web en dist. Las dos pruebas de navegador requieren Chrome instalado y usan la última compilación. Los archivos de salida de esas pruebas quedan en output.

Consultá [la documentación técnica](TECNICA.md) y [el informe de pruebas](PRUEBAS.md).

### Sonido 3D
Con auriculares estéreo, iniciá la partida y dejá el helicóptero a un costado de la pantalla. Girá con Q o E hasta que pase al otro lado y escuchá cómo se desplaza el rotor. Acercá y alejá con la rueda para comparar volumen y claridad. Hacé clic en el río en el minimapa para escuchar la corriente. El parlante silencia toda la mezcla. La pausa detiene los sonidos del mapa.

Para escuchar la actividad industrial, acercate a la fábrica y encargá un blindado. La prensa se oye mientras haya unidades en producción. En campo abierto se distinguen las ráfagas, las aves de día y los grillos de noche. Las fachadas producen reflejos breves y en la montaña los sonidos tardan más en apagarse.

### Radio de Austral
Las voces en castellano rioplatense vienen incluidas en Jugar.html. Cuando atacan cualquier edificio, fuente de energía, defensa u obra de Austral, la radio alterna «¡Defiendan, boludos!» y «¡Fuego en el hoyo!» entre ataques. El aviso identifica el componente afectado. Cada estructura tiene su propia espera de 15 segundos. Los ataques que comienzan dentro de tres segundos se agrupan en un único llamado con los nombres de los objetivos. Si una tropa terrestre o aérea devuelve el fuego contra el agresor en los primeros cuatro segundos, responde por radio. Las alertas usan las voces argentinas de la jefa de operaciones y de la unidad terrestre de Sound. «Perdimos la capital» se reserva para la derrota definitiva. Durante el grito bajan los efectos de combate y se conserva la respuesta por radio hasta que termina. Elegí un arquitecto con B o un blindado con el mouse. Probá tres selecciones rápidas del mismo tipo para escuchar una respuesta informal. Incluye «Che, boludo, ¿qué pasa?». Hay una espera de 20 segundos entre bromas.

Con M seleccionás el ejército. Si hay unidades terrestres y aéreas en el grupo, ambas tripulaciones se turnan al responder a tus órdenes. Dejá terminar cada respuesta para escuchar la siguiente. La central anuncia ataques, obras, unidades, investigaciones, problemas de energía y el resultado de la partida. El parlante controla también las voces.
