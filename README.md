# Age of Civilization: 2050

## Empezar a jugar

**Inicio predeterminado en Windows.** Hacé doble clic en [Jugar.cmd](Jugar.cmd) junto a Jugar.html. Abre la portada en una ventana de Chrome o Edge con un perfil exclusivo para el juego. Las partidas de ese perfil se guardan por separado. Si no encuentra esos navegadores, abre el HTML con el predeterminado.

**Desde Jugar.html.** La música empieza sola con la portada. Si el navegador bloquea el sonido automático, suena con el primer clic, toque o tecla. También vale tocar la pantalla mientras carga: en ese caso la portada aparece ya con música. Para que empiece siempre sola, permití el sonido de la página en los ajustes de sitio del navegador. Al iniciar o continuar una partida, la música se corta de inmediato. El parlante de la partida controla los efectos y la radio.

La versión HTML funciona en Chrome o Edge de escritorio con WebGL 2 y aceleración gráfica. Incluye el juego, las fuentes y las licencias. Funciona sin instalar Node, iniciar un servidor o conectarse a internet. Se juega con teclado y mouse o con los dedos. La cámara inicial recorre el escenario elegido mientras elegís si iniciar o consultar la ayuda.

En escritorio, esta edición experimental inicia en **Realista**. Pulsá **P** y hacé clic en **Gráficos** para alternar entre Realista, Cinematográfico y Rendimiento. Volvé a pulsar P para jugar. El sonido se activa al iniciar y podés silenciarlo con el parlante.

Realista y Cinematográfico mantienen la nitidez del perfil durante las batallas. Rendimiento ajusta automáticamente la resolución. Para habilitar ese ajuste en cualquier perfil podés abrir `Jugar.html?nitidez=adaptativa` desde el navegador.

El suelo oscurece con la lluvia y tarda en secarse. Los blindados dejan huellas y los impactos dejan quemaduras y cráteres. Son marcas visuales temporales que desaparecen al recuperar la partida. Los cráteres no alteran el camino de las unidades.

Abrí [el comparador local](comparativa/index.html) para contrastar las imágenes conceptuales con el juego o elegir Original y Realista en los desplegables. Consultá [Computación gráfica](COMPUTACION_GRAFICA.md) para estudiar el motor. El ZIP histórico Age-of-Civilization-2050.zip del repositorio pertenece a la primera etapa.

## Celular y tablet

La pantalla se adapta a tablet y a celular, vertical u horizontal. En horizontal se ve más mapa. Hay dos maneras de abrirlo:

- **Por wifi.** En la computadora ejecutá `npm run compartir` y abrí en el celular la dirección que muestra. Ambos tienen que estar en la misma red. Si Windows pregunta, permití el acceso en redes privadas.
- **En internet.** Subí el contenido de `publicar/` a cualquier alojamiento de páginas y abrí el enlace. `npm run build` la actualiza.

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

## Dificultad

El botón **Dificultad** de la portada alterna entre tres niveles. Vale para la próxima partida nueva y se recuerda. Una partida guardada conserva la suya.

| Nivel | Salida base de Carmín en el Valle | Intervalo base por rival | Máximo de primera línea |
|---|---:|---:|---:|
| Tranquila | 3 min 25 s | 200 s | 4 |
| Normal | 1 min 55 s | 145 s | 7 |
| Difícil | 1 min 30 s | 110 s | 10 |

La personalidad modifica estos tiempos. Para salir necesitan tropas disponibles y una base sin amenazas inmediatas. En Difícil pueden reagruparse en 50 segundos después de una retirada.

Cada rival suma artilleros con mortero, que acompañan a las oleadas: uno desde los 8 minutos en Tranquila, hasta dos desde los 5 min 30 s en Normal y hasta tres desde los 3 min 50 s en Difícil. Apuntan mejor a los edificios y a las tropas quietas. Los helicópteros y drones los alcanzan sin riesgo de recibir sus proyectiles.

Costos, daño, vida y extracción son iguales en los tres niveles.

## Personalidades estratégicas

En la portada abrí **Rivales** y elegí la estrategia de Carmín e Índigo por separado. **Automática** rota con cada partida nueva y evita repetir el perfil del otro rival. También podés elegir la misma estrategia para ambos manualmente. Consultá sus perfiles con **P** o seleccionando una unidad rival. Las partidas anteriores a esta versión conservan el comportamiento clásico.

| Personalidad | Plan | Primera salida respecto del horario base |
|---|---|---|
| Expansionista | Contrata un geólogo temprano, amplía el equipo a siete mineros y explota nuevas vetas. | 10 s después |
| Militarista | Investiga armamento primero, aumenta la vanguardia dentro del cupo y acorta los intervalos. | 16 s antes |
| Tecnológica | Reserva espacio para un dron, investiga aviación y prioriza fuentes eléctricas detectadas. | 15 s después |
| Defensiva | Instala torretas antes del laboratorio, deja una reserva y responde tras resistir un asalto. | 30 s después |
| Oportunista | Adelanta su salida cuando otro rival combate cerca de tu capital y busca instalaciones vulnerables. | 5 s después |

Los drones de reconocimiento usan el mismo presupuesto, cupo y tiempo de fabricación que cualquier otro dron. Las observaciones duran 65 segundos. El humo y la neblina reducen la detección. Las fábricas pueden cambiar su producción ante vehículos terrestres, aeronaves o defensas antiaéreas observadas. Los geólogos generan reservas neutrales que cualquiera puede aprovechar.

Cuando una oleada reúne al menos cuatro unidades, dos de ellas combatientes terrestres de primera línea, puede dividirse para usar dos puentes abiertos y llegar por flancos distintos. Las columnas salen juntas y sus tiempos de llegada dependen del camino. En el Delta destruir puentes limita estas maniobras.

- **Se repliegan.** Evalúan la vida restante y la fuerza defensiva. La IA defensiva se retira antes que la militarista. Una superioridad abrumadora puede acelerar la retirada.
- **Buscan tu punto débil.** Tras un rechazo pueden elegir otra instalación detectada. Si no hay información reciente, vuelven a apuntar a la capital.
- **Contraatacan.** En Normal y Difícil, si perdés de golpe más de la mitad de un ejército importante, adelantan el próximo ataque. Tenés unos 15 segundos antes de que salgan.
- **Se reagrupan al tomar tu capital.** Unos segundos después salen a buscar al ingeniero y las fuentes. Conviene tener al ingeniero lejos del combate.

## Veteranía

Cada unidad armada de los tres bandos conserva su experiencia (XP) al sobrevivir, repararse y reanudar una partida. Seleccioná una sola unidad para ver el rango y cuánto falta para ascender. En computadora, dejá el puntero sobre el rango para ver las bonificaciones y bajas militares.

| Rango | XP desde | Daño adicional | Reducción del daño por impactos |
|---|---:|---:|---:|
| Recluta | 0 | 0 % | 0 % |
| Veterano | 100 | 5 % | 0 % |
| Especialista | 250 | 5 % | 10 % |
| Élite | 500 | 15 % | 10 % |

Cada punto de vida quitado a una unidad armada da 0,5 XP y el golpe final suma 25 XP. Una estructura enemiga terminada da 0,1 XP por punto de vida. No se premia atacar civiles, transportes, puentes, minas ni obras incompletas. La protección no cubre la contaminación. La bonificación de daño se aplica desde la siguiente ráfaga.

## Guardar y continuar

No hace falta guardar a mano. El juego guarda cada 20 segundos, al pausar y al cerrar o recargar la pestaña. Al volver, la portada muestra **Continuar partida** y los minutos jugados en cada escenario.

- En **Partidas** hay tres espacios manuales por escenario, el autoguardado y dos copias anteriores. Se recuperan recursos, tropas, obras, clima, cámara y grupos de Ctrl + 1 a 9. La miniatura muestra el terreno en el momento del guardado.
- Para guardar manualmente, pulsá **P → Partidas → Guardar**. La opción está disponible desde el inicio. Confirmá antes de reemplazar o borrar una copia. **Cargar** durante una partida recarga la página para restaurar también el escenario.
- Para trasladar la partida, elegí **Exportar**. En el otro navegador abrí el mismo escenario, entrá en **Partidas** y pulsá **Importar** en el espacio manual elegido. Seleccioná el JSON y luego **Cargar**. Si falla el almacenamiento local, usá **Exportar actual** desde la pausa.
- **Nueva partida** reemplaza la guardada de ese escenario recién a los 30 segundos de juego. Si la elegiste sin querer, recargá antes.
- Al ganar o perder, se elimina el autoguardado principal. Las dos copias anteriores y las manuales siguen disponibles.
- Los espacios locales pertenecen a ese navegador y perfil. Exportá tus copias antes de borrar sus datos o cerrar una sesión de incógnito.

## Estadísticas

Desde la pausa consultá los datos de Austral. Tras una victoria o derrota, usá **Estadísticas** para comparar los tres bandos. Elegí un indicador y mové el deslizador para leer los valores de cada momento. La tabla muestra el último estado y la cronología reúne los acontecimientos más recientes.

Se registran población, extracción acumulada de metal y cristal, generación y demanda eléctrica, unidades creadas y perdidas, bajas infligidas, edificios construidos y poder militar. Este último es un índice de fuerza de las tropas activas basado en vida, protección y daño sostenido. Las pérdidas pueden incluir tropas eliminadas al caer una capital sin que el atacante reciba bajas adicionales.

El registro empieza con una muestra cada 10 segundos. En partidas largas se amplía el intervalo para limitar el tamaño de los guardados. Las partidas antiguas comienzan a registrar desde la reanudación y las tropas sin experiencia previa empiezan como reclutas.

## Objetivo de los tres escenarios

Dirigís Austral, la ciudad turquesa. Carmín e Índigo se expanden al otro lado del río. Para ganar, eliminá los dos centros cívicos rivales. Austral puede seguir peleando si cae su capital. El mapa está visible desde el inicio. La partida se guarda sola y podés seguirla otro día.

**Si cae tu centro cívico**, necesitás al menos un ingeniero vivo y una fuente de energía terminada. Una solar cuenta aun de noche. El combate se pausa al caer la capital. Pulsá **Elegir ubicación** para recorrer el mapa con el reloj detenido. Al colocar la obra o cancelar se reanuda el combate. Con **Seguir al mando** volvés a jugar de inmediato y podés reconstruir después con **Sin capital · Reconstruir gratis** o con un ingeniero (**G**). Marcá terreno libre lejos del fuego. La obra requiere 18 segundos de trabajo y no consume metal ni cristal. Defendé al ingeniero y la fuente hasta que se complete. Si se destruye la obra, podés volver a intentarlo mientras cumplas esas dos condiciones. Si falta alguna antes de completar el centro, perdés y la pantalla explica el motivo. La regla de recuperación se aplica solo a Austral.

1. Tus tres mineros ya extraen metal y cristal. Encargá dos más en el centro cívico o con **R**. Al salir van solos a un yacimiento.
2. Con **B** elegís al arquitecto y con **G** al ingeniero, que arma torres y torretas. Seleccioná un edificio y buscá un terreno donde su silueta se vea verde. Hacé clic para iniciar la obra. Si recibe otra orden, la construcción se interrumpe. Podés reanudarla con clic derecho o sumar varios especialistas a la misma obra.
3. Sumá complejos militares para formar más infantería a la vez y protegé el acceso a la ciudad. Revisá el rayo de la barra superior. El primer número es el consumo y el segundo, la generación. Cada día dura cuatro minutos. Reservá energía para la noche.
4. Construí un laboratorio para mejorar el suministro, automatizar la extracción o investigar armamento. Pasá el puntero por los botones para conocer costos, duración y requisitos.
5. Hacé clic izquierdo sobre una unidad y otro en el suelo para moverla. Para formar un grupo, mantené apretado el izquierdo y arrastrá un marco sobre tus unidades. El número indica cuántas seleccionás. Soltá y hacé clic en el destino. El grupo sigue seleccionado para la próxima orden. Con Esc lo deseleccionás.
6. Seleccioná tus tropas y hacé clic izquierdo o derecho sobre una unidad o edificio rival para atacar. Para consultar los datos de un rival, deseleccioná antes con Esc. Las unidades terrestres buscan los puentes, las aéreas cruzan directamente. En reposo las unidades militares responden automáticamente a amenazas cercanas.

## Defensa automática

Pulsá **G**, elegí la defensa y hacé clic en terreno libre. El círculo de alcance aparece al colocar o seleccionar una defensa. El color rojo durante la colocación indica un lugar no disponible.

| Defensa | Metal | Cristal | Tiempo base | Consumo | Vida | Alcance | Daño por ráfaga |
|---|---:|---:|---:|---:|---:|---:|---:|
| Torreta automática | 75 | 10 | 6 s | 5 MW | 310 | 8 | 12 en 3 tiros |
| Torre antiaérea | 125 | 25 | 9 s | 9 MW | 550 | 13 | 27 en 2 tiros |

**La torreta frena todo lo que se acerque:** tropas, blindados y aeronaves. **La antiaérea solo les tira a aviones, helicópteros, drones y paracaidistas que estén a su alcance,** con un 75 % más de daño mientras vuelan. No responde a tropas ni blindados, así que no reemplaza a la torreta. Los rivales construyen una de cada una. Ambas aprovechan las mejoras de armamento y dejan de disparar durante un apagón.

## Paracaidistas rivales

El viento desplaza a los paracaidistas durante los seis segundos de descenso. Si una construcción o una nube radiactiva ocupa el punto previsto, buscan terreno libre cerca al saltar y al aterrizar.

Un rival con Aeronáutica manda un avión de transporte sobre tu ciudad. Un aviso anuncia su salida y el minimapa lo marca con un aro blanco.

- **Caen en puntos distintos y elegidos.** Buscan edificios separados y lugares que ninguna torre, torreta ni la capital alcance. Si no queda ningún hueco, saltan donde haya menos defensas.
- **Lejos de una torre, no los ve ni los daña.** Dentro de su alcance les tira durante los 6 segundos de caída y también en tierra.
- **Atacan edificios con RPG** a 7 de distancia, con 36 de daño por cohete. Contra tropas hacen 13. No alcanzan aeronaves.
- **Llevan 8 cohetes.** Después se repliegan a pie. Tienen 80 de vida: un par de soldados o un blindado los sacan.
- **El avión se puede derribar.** Tiene 420 de vida. Si cae antes de terminar el recorrido, no saltan los que faltan.
- **Frecuencia por rival.** Tranquila: 2 cada 6 minutos, desde los 8. Normal: 3 cada 5 minutos, desde los 5 y medio. Difícil: 4 cada 3 min 50 s, desde los 4 y medio. El segundo rival empieza más tarde. Cada paracaidista les cuesta 45 de metal y 10 de cristal, y un apagón los deja sin saltos.

## Minas antitanque

El ingeniero (**G**) entierra minas por 40 de metal y 10 de cristal. Cada una lleva 3 segundos y podés tener hasta 12. Después de marcar la primera, seguí haciendo clic para colocar más. Esc o clic derecho terminan.

- **Solo detonan por el peso de un blindado enemigo.** La infantería, los mineros y las aeronaves pasan sin activarlas. Tus blindados conocen el campo y tampoco las activan.
- **Daño:** 170 al blindado que la pisa, que tiene 260 de vida, y la mitad a otros blindados enemigos a menos de 2,2. No dañan edificios ni infantería.
- **No frenan el paso.** Conviene enterrarlas en los puentes de acceso, fuera de la calzada, y en los caminos a tu capital.
- **Los rivales también las usan.** Si juntás cinco blindados o más, cada uno entierra hasta 4 en Normal y 8 en Difícil durante toda la partida (3 y 6 a la vez), sobre el camino a su capital. En Tranquila no las usan.
- **Cómo pasar un campo minado.** Mandá un soldado o un helicóptero adelante. Cualquier unidad salvo un blindado descubre las minas rivales a menos de 6 de distancia. Seleccioná al ingeniero con **G** y hacé clic sobre una mina descubierta. Desactivarla lleva 3 segundos desde que llega. Si le das otra orden, se interrumpe el trabajo. También podés atacarla o rodearla.
- Si el constructor encuentra una mina oculta en la obra, recuperás los materiales y la mina queda señalada.

## Mineros, geólogos, arquitectos e ingenieros

| Oficio | Tecla | Qué hace |
|---|---|---|
| Minero (55 de metal) | N | Extrae metal y cristal, y excava yacimientos nuevos donde le marques. Libre, trabaja solo: uno en cristal cada tres en metal. Es quien paga todo lo demás |
| Geólogo (90 de metal) | Centro cívico | Busca vetas en la zona que le marques y acelera la extracción cuando ya hay seis. Lleva casco azul y chaleco verde |
| Arquitecto (70 de metal) | B | Levanta edificios y repara estructuras a martillazos |
| Ingeniero (80 de metal) | G | Reconstruye la capital, construye torres antiaéreas y torretas. En la fábrica arma blindados, drones y helicópteros. También repara vehículos |

- **Reparar lleva tiempo.** Cada martillazo devuelve 9 puntos de vida y cuesta metal. Recuperar media capital lleva algo más de un minuto. Nadie repara bajo fuego: la estructura tiene que pasar 15 segundos sin impactos.
- **Sin ingeniero no hay vehículos.** El pedido espera hasta que haya uno en la fábrica. Con dos o tres, se arma más rápido.
- **El minero también excava.** Seleccionalo con **N** y hacé clic en terreno libre, fuera del centro de la ciudad. Excava 12 segundos, descubre un yacimiento y se queda a explotarlo. Si el punto no sirve, busca uno cerca. Por su cuenta abre una excavación cuando el yacimiento que le toca ya tiene cuatro mineros o cuando no queda ninguno a su alcance. Si va en grupo con otras tropas, solo las acompaña.
- **Nuevos yacimientos.** El geólogo sale a explorar solo o podés mandarlo a otra zona con un clic. Camina hasta un sitio libre, excava 12 segundos y descubre una reserva neutral. Alterna 600 de metal y 350 de cristal. Los mineros de cualquier ciudad pueden extraerlos. Tras cada hallazgo sale enseguida a buscar otro, para que los mineros tengan adónde ir cuando se agota el suyo. Con seis vetas nuevas activas, contando las de los mineros, no abre otra hasta que se agote alguna. Mientras tanto estudia el yacimiento donde haya más mineros tuyos, que extraen ahí un 25 % más rápido. Varios geólogos no suman más en el mismo yacimiento. Detener interrumpe la búsqueda hasta que lo vuelvas a mover.
- Los arquitectos, ingenieros y mineros libres buscan trabajo solos. Si los mandás a un lugar o los detenés, se quedan ahí hasta la próxima orden.
- Los rivales siguen las mismas reglas, pero no reparan sus fuentes de energía ni trabajan durante un apagón.

## Día y noche

Un día completo dura cuatro minutos y la partida empieza a las 9. El mediodía llega a los 30 segundos, el atardecer a 1 min 20 s, la noche a 1 min 50 s y el amanecer a los 3 min 30 s. Cada momento tiene su luz, y de noche se encienden ventanas y faroles.

## Complejo militar

Reemplaza a las viviendas. Cada ciudad empieza con uno y el arquitecto puede construir más (140 de metal y 20 de cristal, 12 s). Forma soldados y artilleros un 50 % más rápido que el centro cívico, tiene su propia cola de cinco pedidos y sigue trabajando si el centro cae. Los pedidos hechos con **R** se reparten solos entre el centro y los complejos. Cada ciudad admite hasta 64 unidades, sin depender de los edificios. Las viviendas de partidas guardadas se convierten en complejos.

## Clima

El cielo cambia cada 55 segundos entre despejado, nublado, viento, lluvia y tormenta, y se combina con el ciclo de día, atardecer y noche. La secuencia varía en cada partida. El reloj muestra el momento del día y el clima.

- Las nubes reducen hasta un 60 % la energía solar.
- El viento fuerte lleva cada parque eólico hasta unos 35 MW.
- La lluvia frena hasta un 15 % a las unidades terrestres.
- En las tormentas caen rayos con su trueno y el campo se llena de charcos, que tardan cerca de un minuto en secarse. En una de cada dos, además, graniza durante unos 35 segundos. No dañan nada.
- El viento arrastra la radiación. Cada partida tiene un rumbo dominante; pasá el cursor por el reloj para verlo.

### Neblina

Un día sí y uno no, desde las 7 hasta pasado el mediodía: se cierra de a poco y dura cerca de un minuto. En algunas partidas empieza el segundo día y en otras, el tercero. Un cartel avisa cuando se cierra y cuando se levanta.

- **Las tropas rivales aparecen recién a 13** de tus unidades o edificios. Los edificios, el avión y los paracaidistas que caen se ven siempre.
- **Todas las armas pierden un tercio del alcance,** las tuyas y las rivales. La antiaérea y el centro cívico pierden solo un 15 %, porque tienen radar. El círculo de alcance se achica.
- **Los rivales tardan más en ver tus ataques.** Es buen momento para sorprenderlos, aunque hay que acercarse más para tirar.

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

## Mando táctico

Elegí combatientes o pulsá **M** para seleccionar el ejército. Abrí **Tácticas (Y)**. Si la selección incluye civiles, quedan fuera del grupo táctico. Tocá una formación y marcá un destino en el suelo. Volvé a tocar la misma formación para recuperar la distribución automática. La elección vale hasta cambiar de selección.

| Formación | Distribución al llegar |
|---|---|
| Línea | Frente perpendicular al rumbo de marcha |
| Columna | Una fila orientada en la dirección del avance |
| Cuña | Punta hacia el destino y dos alas por detrás |
| Dispersión | Mayor distancia entre puestos |
| Círculo | Anillo alrededor del punto elegido |

Cada unidad elige su camino para sortear edificios y cruzar puentes. El terreno puede desplazar los puestos. La formación se arma al llegar.

- **Patrullar** alterna entre la posición de partida de cada unidad y el destino marcado. Las tropas se detienen para combatir.
- **Mantener posición** permite disparar sin perseguir. **Detener** libera la posición.
- **Escoltar** requiere tocar otra unidad propia, por ejemplo un minero. Si la escolta se rezaga, primero intenta alcanzarla.
- **Avanzar atacando** interrumpe la marcha para combatir y después sigue hacia el destino.

**Esc** cancela la elección pendiente. También podés señalar un destino con clic derecho en el minimapa, salvo para escoltar. En celular tocá el terreno para confirmar.

### Puntos de reunión

Seleccioná un centro cívico, complejo militar o fábrica terminado. Pulsá **Reunión** y marcá suelo libre con acceso terrestre. La bandera se ve al seleccionar ese edificio. Las tropas que salgan después irán al punto. Los civiles conservan sus tareas automáticas. **Quitar bandera** deja de enviar nuevas tropas. Las ya despachadas siguen en camino. Las banderas y órdenes activas se guardan con la partida.

### Alertas de defensa

**T** centra la cámara en el último impacto informado sin cambiar la selección. Un círculo rojo pulsa en el minimapa durante 15 segundos. Abrí **Alertas** para consultar los cinco avisos más recientes de la sesión. Cada fila muestra el estado actual, el sector y el minuto del impacto. Tocala para ir al lugar. **Reforzar** envía hasta cuatro combatientes libres cercanos con la orden de avanzar atacando.

## Reclutar para el ataque

Pulsá **R** o el cohete de la derecha para abrir **Mineros y tropas** desde cualquier lugar del mapa.

1. Elegí con **Pedir de a** si cada clic encarga 1, 3 o 5 unidades.
2. Hacé clic en la unidad. Mineros, soldados y artilleros salen del centro cívico. Blindados, drones y helicópteros salen de la fábrica y necesitan un ingeniero.
3. Mirá el texto debajo de cada botón. En verde dice para cuántas alcanza. En rojo marca lo que falta: metal, cristal, fábrica o investigación. En amarillo, el pedido entra pero espera, por ejemplo por falta de ingeniero. Pasá el puntero para ver cómo resolver cada faltante.

El **artillero** (75 de metal y 10 de cristal) pelea con mortero. Al llegar a distancia se arrodilla, lo apoya en 1,5 segundos y dispara en arco cada 3 segundos:

- **Alcance:** 12, por encima de un blindado. No puede tirar a menos de 3 ni contra aeronaves.
- **Daño:** 34 en el centro, y menos hacia el borde de una zona de 2,3. Contra edificios suma un 40 %.
- **Puntería:** el proyectil tarda más de un segundo en caer. Apunta adonde va el blanco, así que quien cambia de rumbo lo esquiva.
- Si se mueve, pliega el mortero y debe volver a apoyarlo. Tiene poca vida: conviene llevar soldados o blindados adelante.

Cada edificio admite hasta cinco pedidos en cola.

## Infantería y armamento

Reclutá soldados en el centro cívico (45 de metal cada uno). Van a pie. En el Delta cruzan el río en lancha.

En el laboratorio, **Armamento I** mejora el daño un 20 % y **Armamento II** eleva el beneficio total al 40 %. Se aplican a soldados, vehículos armados, aeronaves y torres, incluidos los existentes. Un soldado pasa de 8 a 9,6 y luego a 11,2 de daño por ráfaga.

Las barras sobre las unidades y edificios muestran vida en el color de cada equipo. El contorno blanco indica selección. El dorado advierte que queda un 25 % de vida o menos en un objetivo sin seleccionar. El panel inferior muestra los puntos de vida (PV) y, por separado, el progreso de la obra o la producción en azul.

## Central nuclear y misil balístico

1. Investigá Red inteligente, construí la **central nuclear** y completá Armamento I y II.
2. Investigá **Programa balístico** (260 de metal, 160 de cristal, 32 s). Exige la central en pie.
3. Con un arquitecto construí el **silo** (350 y 200, 24 s). El botón está siempre a la vista y dice en rojo qué paso falta. Hay uno por ciudad.
4. Seleccioná el silo y pulsá **Armar misil** (400 y 300, 90 s con energía completa). Mientras se arma consume 60 MW.
5. Pulsá **Lanzar** y hacé clic en el blanco, o clic derecho en el minimapa. Esc o clic derecho en el terreno cancelan antes de lanzar.

El misil llega a cualquier punto en 12 segundos. El daño dentro del círculo rojo disminuye desde 1200 en el centro hasta unos 480 justo antes del borde, a 9 de distancia. El círculo verde marca la radiación inicial en un radio de 11. El arco exterior indica cuánto tiempo queda.

**Tiene consecuencias:**

- **No distingue bandos.** También daña a tus tropas y edificios.
- **La capital resiste.** Pierde como máximo la mitad de su vida total y el misil nunca la remata.
- **Deja radiación durante 2 minutos.** Toda unidad que esté adentro, terrestre o aérea, pierde un 3 % de su vida máxima por segundo. No se puede construir, reparar ni extraer.
- **El viento mueve la nube.** En 2 minutos recorre entre 9 y 17: con viento fuerte avanza casi el triple de rápido que con el cielo despejado. Lo que deja atrás se libera y lo que alcanza se contamina, también en tu ciudad. Al elegir el blanco, la flecha y el segundo borde verde muestran hasta dónde llegaría con el viento de ese momento. Es una orientación: el viento cambia de fuerza y gira de a poco.
- **Provoca una represalia.** Los rivales con energía adelantan el ataque: salen unos 25 segundos después del lanzamiento, con todas las tropas disponibles.
- **La central es un riesgo.** Si la destruyen, contamina un radio de 9 durante 90 segundos. Conviene construirla lejos del centro y defenderla.

### Descontaminar

Seleccioná uno o más ingenieros (**G**) y mandalos a la zona verde, o a un edificio tuyo que haya quedado adentro. Cada ingeniero quita 2 segundos de radiación por segundo, además del que pasa solo. El traje reduce la dosis a la mitad, pero igual pierden vida mientras trabajan:

| Ingenieros | Zona de un misil (120 s) | Zona de una central (90 s) |
|---:|---|---|
| 1 | 41 s, le queda 41 % de vida | 32 s, le queda 56 % |
| 2 | 25 s, les queda 64 % | 20 s, les queda 73 % |
| 3 | 19 s, les queda 74 % | 15 s, les queda 80 % |

Los tiempos incluyen la llegada desde el borde y suponen vida completa. Un ingeniero herido puede morir antes de terminar: al 30 % de vida aparece un aviso para que lo saques. Lo que ya limpió no se pierde. Si el viento mueve la nube, el ingeniero la sigue. Los ingenieros nunca entran por su cuenta y los rivales no descontaminan.

**Cuándo conviene.** Armarlo lleva tiempo y recursos que faltan en la defensa. En Difícil, seguí atacando mientras se arma: quedarse esperándolo suele costar la partida. Sirve para acelerar el final contra el segundo rival, no para reemplazar al ejército.

Sin central no se puede armar otro misil y durante un apagón no se puede lanzar. Por ahora los rivales no construyen silos.

## Cortinas de humo

Seleccioná uno o más blindados y pulsá **Humo** (C). Sale una nube de 4,2 de radio delante de cada uno.

- **Nadie ve ni apunta a través del humo,** ni vos ni los rivales. Las tropas rivales que quedan adentro o detrás desaparecen de la pantalla y del minimapa. Los edificios se siguen viendo, pero no se les puede tirar.
- **A 3 de distancia se ven igual.** Quien ataca a través del humo se acerca hasta ver el blanco. El mortero espera a que se disipe.
- **Dura 12 segundos y se recarga en 45.** El viento la corre. Si varios blindados están juntos, sale una sola cortina y los demás guardan su carga: «Humo ×2» indica cuántas quedan.
- **Los rivales la usan para replegarse.**
- El avión y los paracaidistas que todavía caen pasan por encima. El misil balístico se puede lanzar igual.
- Un camión o blindado quemado también estorba un poco la puntería durante 8 segundos, pero no oculta a nadie.

## Explosiones y restos

**Los blindados quedan apoyados en el suelo al explotar.** Un impacto de mortero, RPG, mina o misil puede lanzar y volcar al vehículo minero. Los soldados también pueden salir despedidos. Un disparo común no los mueve.

Tras la explosión, los restos arden hasta los 5,7 segundos desde el impacto. Al apagarse las llamas cesa el crepitar. El humo negro se aclara y se disipa hacia los 13 segundos. El casco desaparece a los 14 segundos. Las lanchas se hunden y los puentes dejan escombros en ambas orillas. Si cae un artillero con el mortero desplegado, arde el arma. Los impactos de mortero en tierra también dejan una llamarada breve. El fuego es visual, sin daño adicional ni obstáculos para las unidades.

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
| Y / T | Tácticas / ir al último ataque |
| B / G / N | Recorrer arquitectos / ingenieros / mineros |
| R / X | Reclutar / lista de objetivos |
| C | Lanzar una cortina de humo con los blindados elegidos |
| I / U | Seleccionar infantería a pie / desembarcar de la lancha |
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
node guardado-check.mjs
node progreso-check.mjs
node mando-check.mjs
node rivales-check.mjs
node balance.mjs normal militarista defensiva
node dificultad-check.mjs
node ciclo-check.mjs
node seguridad-check.mjs
node mortero-check.mjs
node misil-check.mjs
node mina-check.mjs
node materiales-check.mjs
node excavacion-check.mjs
node tormenta-check.mjs
node carga-check.mjs
node final-check.mjs
node limpieza-check.mjs
node fps.mjs valle realista
node dialogo-check.mjs
npm.cmd run build
npm.cmd run check
npm.cmd run victory
~~~

El servidor de desarrollo muestra la dirección en la terminal. Usá otra terminal para las pruebas o detenelo con Ctrl+C. La compilación genera Jugar.html y una versión web en dist. Las dos pruebas de navegador requieren Chrome instalado y usan la última compilación. Los archivos de salida de esas pruebas quedan en output.

Consultá [la documentación técnica](TECNICA.md) y [el informe de pruebas](PRUEBAS.md).

### Sonido 3D
Hay nueve sonidos de armas con muestras generadas con Sound y mezcladas para el juego. Se distinguen fusil, ametralladora del centro cívico, torreta, antiaérea, cañón del blindado, mortero, helicóptero, dron y RPG. También tienen muestras propias las explosiones, las minas, los impactos y el agua. El HTML incluye todos los efectos.

El cauce se escucha al acercar la cámara a la costa. El volumen y la posición se calculan desde la orilla más cercana, incluidas las islas. Sobre el agua la corriente queda centrada. Tiene un canal reservado aunque haya muchos vehículos cerca.

Con auriculares estéreo, iniciá la partida y dejá el helicóptero a un costado de la pantalla. Girá con Q o E hasta que pase al otro lado y escuchá cómo se desplaza el rotor. Acercá y alejá con la rueda para comparar volumen y claridad. Hacé clic en el río en el minimapa para escuchar la corriente. El parlante silencia toda la mezcla. La pausa detiene los sonidos del mapa.

Para escuchar la actividad industrial, acercate a la fábrica y encargá un blindado. La prensa se oye mientras haya unidades en producción. En campo abierto se distinguen las ráfagas, las aves de día y los grillos de noche. Las fachadas producen reflejos breves y en la montaña los sonidos tardan más en apagarse.

### Radio de Austral
Las voces en castellano rioplatense vienen incluidas en Jugar.html. Cuando atacan cualquier edificio, fuente de energía, defensa u obra de Austral, la radio alterna «¡Defiendan, boludos!» y «¡Fuego en el hoyo!» entre ataques. El aviso identifica el componente afectado. Cada estructura tiene su propia espera de 15 segundos. Los ataques que comienzan dentro de tres segundos se agrupan en un único llamado con los nombres de los objetivos. Si una tropa terrestre o aérea devuelve el fuego contra el agresor en los primeros cuatro segundos, responde por radio. Las dos exclamaciones usan la voz argentina de la jefa de operaciones de Sound. «Perdimos la capital» se reserva para la derrota definitiva. Durante el grito bajan los efectos de combate y se conserva la respuesta por radio hasta que termina. Elegí un arquitecto con B o un blindado con el mouse. Probá tres selecciones rápidas del mismo tipo para escuchar una respuesta informal. Incluye «Che, boludo, ¿qué pasa?». Hay una espera de 20 segundos entre bromas.

Con M seleccionás el ejército. Si hay unidades terrestres y aéreas en el grupo, ambas tripulaciones se turnan al responder a tus órdenes. Dejá terminar cada respuesta para escuchar la siguiente. La central anuncia ataques, obras, unidades, investigaciones, problemas de energía y el resultado de la partida. El parlante controla también las voces.

## Campaña y operaciones

Abrí **Campaña** desde el menú. Cada misión fija las personalidades rivales y usa la dificultad elegida. Podés ganar cumpliendo su objetivo o destruyendo ambas capitales. Las victorias habilitan el mapa siguiente y el navegador conserva tu mejor tiempo por misión. Las partidas libres siguen disponibles desde el selector de escenarios.

- **El primer invierno**. Extraé 1.400 de metal y 420 de cristal e investigá dos tecnologías. Gastar lo extraído no resta progreso y el trueque no cuenta como extracción.
- **Corredor de montaña**. Pulsá el indicador de misión para centrar el círculo amarillo. Acumulá 90 segundos con dos combatientes terrestres propios y sin combatientes terrestres rivales dentro. Si entran enemigos, el contador se detiene y conserva el tiempo ganado.
- **Las islas a oscuras**. Destruí todas las fuentes de energía de ambos rivales. También cuenta una capital destruida.

Abrí **Operaciones** con **O** o el botón del globo. El reloj se detiene mientras decidís. Volvé al mapa para que avancen las operaciones.

- El trueque entrega 70 de metal por 25 de cristal del rival. Cada socio necesita 45 segundos para repetirlo.
- Una tregua cuesta 120 de metal y 40 de cristal. Dura 60 segundos y deben pasar 180 desde la firma para renovarla. El otro rival sigue combatiendo. No podés lanzar misiles durante una tregua ni pactar con un misil en vuelo.
- Un dron libre puede reconocer la base rival y regresar. Con laboratorio y Aeronáutica podés solicitar una observación satelital de 8 segundos. Los informes reflejan los contactos observados y caducan al minuto. Con laboratorio y Automatización podés interferir durante 20 segundos las antiaéreas detectadas. La tregua impide espiar al firmante.
- El centro cívico se amplía según las construcciones terminadas del arquitecto y las tecnologías investigadas. Barrio requiere 5 edificios, Ciudad requiere 6 y 2 tecnologías, y Metrópolis requiere 8 y 4 tecnologías. El apagón apaga las luces y conserva la arquitectura.

El guardado de cada mapa conserva la misión en curso, los acuerdos y los informes. El registro de mejores tiempos es local a cada navegador y se guarda por separado de las copias exportadas.
