Original prompt: Desarrollá un videojuego de estrategia en tiempo real (RTS) tridimensional llamado «Age of Civilization: 2050», inspirado en las mecánicas de Age of Empires, pero ambientado en una civilización moderna con evolución tecnológica hacia el futuro.
Alcance solicitado: terreno, edificios y vehículos originales, economía y cuatro energías, investigación e IA, selección y navegación, combate, minimapa, cámara, día/noche, sonido, cinemática e interfaz en castellano. Probar e iterar, entregar código, instrucciones, documentación e informe para Ryzen 5 5600G.

## Punto de continuidad · 26 de diciembre de 2026

**Para iniciar con música automática en Windows, abrir [Jugar.cmd](Jugar.cmd) junto a [Jugar.html](Jugar.html).** Es la edición autónoma con recursos y voces incluidos. El ZIP histórico corresponde a una versión anterior. El trabajo continúa en `realistic-graphics`. Los commits locales `3240c88` (juego y recursos) y `e582c36` (pruebas) parten de `a89bb33`. Se conserva `main` en `06ce5b4`. Sin fusión ni publicación.

### Versión local · Laboratorio simple, sirena y Tomahawk

g.buildNear(tipo) levanta una obra sin elegir lugar: lo usan el botón Laboratorio del centro cívico y la tecla Z. El panel del laboratorio tiene una rama por renglón, con techs[].gives, precio y requisito (researchState en main.js). Tomahawk: 120 de daño, radio 2,6 y ventaja de 25 % contra edificios. La sirena de audio.js es antiaérea, con canal propio, y también suena con misiles en vuelo. Pruebas: laboratorio.test.js y laboratorio-check.mjs. Falta el balance con jugadores. Sin commit.

### Versión local · Texturas de unidades y hackeo de vehículos

archSurface.js suma cinco acabados (11 a 15) para tropas y vehículos: camuflaje, correaje, chapa con juntas y saltaduras, pintura del bando y pintura civil. espionaje.js suma hijackRules: blindados y helicópteros cambian de bando tras un enlace de 4 s. La regla es igual para las tres ciudades. Los rivales esperan levels[].hijack segundos y cada víctima queda protegida 120 s. El recorrido automático de Cordillera ahora también hackea: sin responder, perdía. Pruebas: secuestro.test.js, secuestro-check.mjs y texturas-check.mjs. Falta el balance con jugadores. Sin commit.

### Versión local · Artillero de racimo y minigun M134

Nueva unidad cluster (110/35, Armamento I): uniforme arena, chaleco ocre y sombrero. El proyectil se abre y suelta ocho bombas. Rinde entre 1,6 y 2 veces el mortero contra grupos y 0,9 contra edificios. El soldado lleva una M134: seis balas por ráfaga en lugar de tres, con el mismo daño total. Su zumbido se sintetiza en audio.js y rifle.wav ya no se incluye en el HTML. Recorridos nuevos: racimo-check.mjs y minigun-check.mjs. audio-check.mjs conviene correrlo solo. Falta probar el balance en partidas completas. Sin commit.

### Versión local · Neblina

Tercera y última parte acordada. Un día sí y uno no, de 7 a 14.30: acorta un tercio el alcance de todos y oculta a las tropas rivales a más de 13. Mediciones en PRUEBAS.md. SHA-256 de Jugar.html 99DF6B89EF7F5F08B2A86A64987159E9098A775798ECD70D6A5387FA39FA18DA. Publicada el 26 de diciembre de 2026 junto con las explosiones y el humo: origin/main 08a95b1.

### Versión local · Cortinas de humo

Segunda de tres partes; faltan los días de neblina. El blindado lanza humo (C) y nadie ve ni apunta a través de él. Los rivales lo usan al replegarse. Mediciones en PRUEBAS.md. SHA-256 de Jugar.html 015DCBA8277F8E17AFA15B8BF2FC5A25BBFFA589F6C740B834FFB1A6291F5CE5. Sin publicación remota.

### Versión local · Explosiones con vuelo, fuego y humo

Primera de tres partes acordadas; faltan cortinas de humo y días de neblina. Morteros, RPG, minas y misiles despiden a soldados, camiones y blindados según su peso. Los restos arden, humean en negro y en gris, y se desvanecen a los 14 s. No cambia daño ni reglas. SHA-256 de Jugar.html 4E1C512A0C30E477EB377DF6F3234237C91524375C636D75F08CE92DD6B03811. Sin publicación remota.

### Versión local · Antiaérea solo contra lo que vuela

La torre tiene cañones que apuntan y solo les tira a aeronaves y paracaidistas a su alcance. La torreta queda como defensa contra tropas y blindados, y los rivales construyen una de cada una. Mediciones en PRUEBAS.md. Pasaron las 123 pruebas de npm test y los recorridos de navegador, incluido antiaerea-check.mjs. SHA-256 de Jugar.html AB17FFD85FD0860554DCEEB82D742A725E9912F48CE633A0F94D091E91AD9AFB. Sin publicación remota.

### Versión publicada · Antiaérea, paracaidistas y portada sin botón

La torre pasó a ser antiaérea y los rivales con Aeronáutica mandan aviones con paracaidistas que atacan edificios con RPG desde fuera del alcance de las defensas. La portada ya no tiene botón de música: suena sola o con el primer gesto, según el navegador, y se corta al empezar. Detalles en README.md, TECNICA.md y PRUEBAS.md. Pasaron las 122 pruebas de npm test y los recorridos de navegador, incluido paracaidas-check.mjs. SHA-256 de Jugar.html EA131B861823FDBCE33A224FD03181EF72538C5E89FDB38E0F62AE16A8E39404. Publicada en origin/main 11df9eb.

### Versión anterior · Nube radiactiva con viento

La radiación avanza con el viento, que ahora tiene rumbo. La puntería y el minimapa muestran el recorrido previsto y los ingenieros siguen a la nube. Detalles en README.md, TECNICA.md y PRUEBAS.md. Pasaron las 113 pruebas de npm test y los recorridos de navegador. SHA-256 de Jugar.html FF1329D29B722FC28568626B9AE04DF0E77ADC174825C8D974272D943796F1D4. Sin publicación remota.

### Medición local · Misil en Difícil

Se volvió a medir con minas y doce semillas mediante misil-balance.mjs. El misil llega y acorta el final si el jugador sigue atacando; falla el plan que lo espera sin atacar. Un misil más barato y rápido no cambió las victorias, así que los valores quedaron igual. Sin cambios en el juego ni en Jugar.html. Resultados en PRUEBAS.md.

### Versión local · Descontaminación con ingenieros

Los ingenieros limpian la radiación si reciben la orden, a cambio de vida. Reglas en cleanup y clean() de sim.js, valores en README.md y mediciones en PRUEBAS.md. Pasaron las 107 pruebas de npm test y los recorridos de navegador, incluido limpieza-check.mjs. SHA-256 de Jugar.html 27DA2F61618D91A4DF66656F5640B01DFBBFDD09ABE58D8E346C44B755117C85. Sin publicación remota.

**Sigue pendiente de la segunda etapa:** silo rival en Difícil.

### Versión anterior · Minas antitanque

El ingeniero entierra hasta 12 minas que detonan solo bajo un blindado enemigo. Se marcan en serie. Los rivales usan hasta 4 en Normal y 8 en Difícil si ven cinco blindados o más; cualquier otra unidad las descubre. Reglas en mineRules y checkMines() de sim.js, valores en README.md y balance en PRUEBAS.md.

Pasaron las 99 pruebas de npm test y los recorridos de navegador, incluido mina-check.mjs. audio-check.mjs pierde a veces la pestaña de Chrome ("Target crashed") cuando corre junto a otros navegadores; solo pasó seis de seis. Causa sin determinar. SHA-256 de Jugar.html 75D17F4C1F80D298F5A2456FBA1F993B0DD473E7ABD146DA134DCD918300FA55. Sin publicación remota.

### Versión anterior · Central nuclear, silo y misil balístico

La central nuclear habilita el Programa balístico, el silo y un misil que alcanza todo el mapa. Deja radiación por 2 minutos, no remata capitales y provoca una represalia de los rivales. Perder la central contamina sus alrededores. Reglas en sim.js, efectos en missile.js, valores en README.md y comparación en PRUEBAS.md.

Pasaron las 91 pruebas de npm test y los recorridos de navegador, incluido el nuevo misil-check.mjs. audio-check.mjs se colgó una vez al correr en paralelo y pasó tres de tres por separado. oficios-check.mjs fallaba desde que se sumó el geólogo porque su lista no lo incluía: quedó actualizada. SHA-256 de Jugar.html DDE6CF3B0549D2DB912A217DE341D6CC2E67EB168679F99F405952586FE0CBCB. Sin publicación remota.

**Segunda etapa, sin implementar:** nube que se mueve con el viento, silo rival en Difícil y descontaminación con ingenieros. Falta probar el balance con jugadores, medir FPS durante el hongo y escuchar los sonidos nuevos.

### Versión anterior · Arranque con música verificado

Jugar.cmd es el inicio de Windows. El acceso anterior lo invoca por compatibilidad. Se habilitó autoplay además del intento explícito de reproducción. Se abrió la ventana independiente en Chrome y se detectó señal en la salida de Windows. En una prueba separada, musica-check.mjs registró la pista en reproducción sin silenciar antes de cualquier interacción, y verificó el corte al jugar. Abrir el HTML en un navegador que bloquee autoplay aún requiere un gesto. SHA-256 de Jugar.html 97399C464F36CD8A8DF7D5470D48DA095DEDF9D5FF01FD06F06BAC7FA215282B.

### Versión anterior · Música automática en Windows

El lanzador abre Chrome o Edge en modo aplicación con reproducción automática y un perfil exclusivo en %LocalAppData%\ProyectoAustral\Juego. Las partidas del navegador habitual siguen allí y no se copian. El HTML conserva el inicio directo y el parlante indica si falta activar la música. Volumen de portada al 78 %. Se corta al iniciar o continuar.

Se verificó el comando generado en Windows sin lanzar la ventana y se probó el HTML sin conexión con musica-check.mjs en Chrome con ambas políticas de reproducción, señal, silencio, bucle, inicio y continuación. Pendiente comprobar la salida de los parlantes del equipo y el navegador integrado, que impidió inspeccionar el archivo local. SHA-256 de Jugar.html y publicar/index.html DAE28FFA42030D594C63BFB3C982852AA301D69A7D40A6CC27C2E34616AC1937. Sin publicación remota.

### Versión anterior · Geólogos y yacimientos

El centro cívico forma geólogos por 90 de metal. Exploran al salir o al llegar a la zona marcada, fuera de los barrios iniciales. Excavan con pico durante 12 s, alternan metal (600) y cristal (350) y descansan 120 s. Hay hasta tres vetas nuevas activas por ciudad. Son neutrales, se agotan y se extraen con mineros. La orden Detener cancela la tarea y otra de movimiento la reactiva.

Pasaron 81 pruebas, incluyendo guardado, extracción, interrupción y reposición. geologia-check.mjs verificó en Chrome sin conexión los tres escenarios, la formación, el avance visible, el primer hallazgo y el tiempo de espera. SHA-256 de Jugar.html y publicar/index.html 7973A6909F2351E03C7208C4501D6BD6B9FE06E8C7E3954FC4C3CD90196CAD90. Sin publicación remota.

Queda evaluar el equilibrio en partidas largas. La IA puede extraer las reservas neutrales y todavía no recluta geólogos.

### Versión anterior · Incendios tras la destrucción

Las torres, torretas, edificios y lanchas ahora dejan restos carbonizados, llamas y humo. Las construcciones se desploman según su avance y las lanchas se hunden. Al caer un puente estalla el tablero y arden los estribos. El artillero conserva la caída y el mortero desplegado arde por separado. El impacto en tierra deja fuego breve. Sin cambios de daño ni de navegación.

Los restos duran hasta 7 segundos. Se mantienen los 24 más recientes en un solo lote de partículas. Queda medir el rendimiento de una batalla con ese máximo en la Ryzen 5 5600G.

Pasaron las 78 pruebas de simulación y las verificaciones en Chrome con fuego-check.mjs, mortero-check.mjs, delta-check.mjs e incendios-check.mjs. El cliente de prueba entró en partida con Jugar.html. SHA-256 de Jugar.html y publicar/index.html C00410165EE13B494E82E1F68C7DF1DDE241A4992F62390711124DA9CF9FA181. Sin publicación remota.

### Versión anterior · Inicio directo

Se retiró la pantalla previa. La portada con los escenarios, la dificultad y las opciones de juego se ve desde el primer momento. La música intenta arrancar automáticamente. Si el navegador exige interacción, se habilita al tocar la portada o pulsar una tecla. Iniciar y Continuar detienen la música y desactivan esos manejadores. Si la primera acción es jugar, la partida empieza directamente sin música.

Pasó musica-check.mjs en Chrome sin conexión con y sin bloqueo automático. Se verificaron la señal de audio, el bucle y el corte al iniciar y continuar. SHA-256 de Jugar.html y publicar/index.html F5357482F4901184AF0539A07892A9297F1DDD93FECE6F58617D0BD0236B89C4. Sin publicación remota.

### Etapa anterior · Intro siempre con música

La música de presentación está activada en todas las aperturas. Se eliminó el control de silencio de la portada y ya no se consulta la preferencia anterior. La portada aparece cuando la melodía comienza a sonar. Si el navegador exige un gesto, Entrar con sonido permite habilitarla con un toque o con Enter. La música termina al iniciar o continuar la partida y no se reactiva al pausar el combate.

Pasaron musica-check.mjs con las dos políticas de reproducción y check.mjs sin conexión. SHA-256 de Jugar.html BC58353C8CDD19D1B5A0E78C86B2D2A21F0E88DD5A3F00F4A5A5190C95A29B65. Sin publicación remota.

### Etapa anterior · Música exclusiva de la portada

Se conserva music/intro_menu.mp3 en bucle. La portada intenta reproducirla al abrir. Antes se ignoraba el bloqueo del navegador. Ahora el botón Escuchar intro permite activar la música con un gesto, sin pantalla intermedia. El volumen de portada pasó de 0,32 a 0,58. Silenciar música conserva la elección al cambiar de mapa en esa pestaña. Iniciar y Continuar detienen la melodía inmediatamente. Se quitó el fundido de 900 ms que invadía la partida.

Se midió la señal en Chrome sin conexión con reproducción automática permitida y bloqueada. No se verificó la salida de los parlantes físicos. Jugar.html y publicar/index.html locales tienen SHA-256 6F32EFF246137E5C375AA2A2E015206572F2433510B0E3D406AFBD2E0F62490B. Sin publicación remota.

### Etapa anterior · Caída de la capital

Se registró la versión local anterior en 5bca77e. La partida seguía avanzando durante la oportunidad de reconstruir. Ahora, al perder el centro cívico, se detiene en el mismo paso de simulación. Si no se cumplen las condiciones de recuperación se muestra la derrota y el motivo. Con al menos un ingeniero y una fuente terminada, el panel en pausa muestra cuántos quedan. Elegir ubicación mantiene el reloj detenido mientras se explora el mapa. Colocar la obra, cancelar o elegir Seguir al mando reanuda la simulación. La recuperación sigue siendo exclusiva de Austral.

Pasaron las 78 pruebas de simulación y los recorridos de recuperación, guardado, radio, check.mjs y client.js. En Chrome se verificaron 30 segundos sin avance en el panel y otros 30 durante la elección del terreno, obra completa, derrota directa y continuación manual. Capturas locales en output/dialogo/resistencia.jpg y resistencia-movil.jpg. Jugar.html y publicar/index.html tienen SHA-256 A9500E422C620D3F56C7EAB73E31F78DD5574D6A9E2CE60E23BDB54215AC6677. Sin publicación remota en esta etapa.

**Siguiente mejora propuesta.** Aprovechar los avisos de defensa para marcar el ataque en el minimapa y saltar a esa posición al pulsar la alerta, sin cambiar la selección. Después, permitir que el jugador asigne un punto de reunión a los refuerzos y evaluar desembarcos rivales en el Delta. Pendiente de implementación.

### Etapa anterior · Entrada con música

El usuario avisó que la portada arrancaba muda. Los navegadores bloquean el sonido hasta el primer toque. Si eso pasa, #enter pide ese toque y la portada aparece ya con música; si el navegador lo permite, no se muestra. Los demás recorridos abren Chrome con sonido permitido y musica-check.mjs prueba los dos casos.

Pasaron las 78 pruebas de npm test y todos los recorridos de navegador. SHA-256 de Jugar.html 07B62520FEA39C1131B21584C630716B4FA700F0464CBE9A6499E7B056056FE1. Ya está en el enlace público.

### Etapa anterior · Sonido por arma y panel compacto en el celular

El usuario probó el enlace: bien en la tablet; en el celular el panel inferior tapaba mucho y no se oían los disparos. Los disparos estaban entre -36 y -42 dB por encima de 500 Hz. Ahora cada una de las ocho armas tiene su timbre y está entre -17 y -27 dB en esa banda. El primer toque reactiva el audio si el teléfono lo suspendió.

En vertical el panel mide lo que necesita: 54 px con una unidad y 97 px con el centro cívico, antes 136 px fijos. El arquitecto llega a 123 px si faltan varios recursos.

Pasaron las 78 pruebas de npm test y los 24 recorridos de navegador. SHA-256 de Jugar.html 1A22CA96B078515110AB3563645EE2D92B3663B59BE68AE4327D92F5D47E77EF. El sonido se midió por señal; falta escucharlo en el teléfono. Esta versión ya está en el enlace público.

### Etapa anterior · Rivales con mortero y música de portada

Los rivales reclutan artilleros de forma gradual según la dificultad. Sin órdenes, la base del Valle cae a los 644, 445 y 336 s en Tranquila, Normal y Difícil (antes 644, 454 y 337). Con el mismo plan de blindados, Normal ganó 24 de 24 y Difícil 20 de 24. Falta contrastarlo con jugadores.

Decisión del usuario: la música suena solo en la portada, encendida por defecto y con botón para silenciarla. Al iniciar la partida se apaga. No volver a extenderla al juego.

Pasaron las 78 pruebas de npm test y los 24 recorridos de navegador. SHA-256 de Jugar.html 84610E4D525FB07865DC176F931B61FFF390D6368B575D1177F46D47F6882411. Los FPS no se volvieron a medir con morteros rivales. Sin probar en un teléfono físico.

Seguridad para publicar: CSP con hash, rechazo de guardados manipulados y carpeta publicar/. npm audit sin vulnerabilidades. La melodía lleva credenciales C2PA que la declaran creada con IA generativa de Google. SHA-256 vigente 561CC4BF4C950B995A550F100675BDA99FF2303743474704D18D8FC0FBD82DC2. Publicado el 25 de diciembre de 2026 en https://javierpereyra-ciencias.github.io/age-of-civilization-2050/ (repositorio público javierpereyra-ciencias/age-of-civilization-2050, solo con los archivos de publicar/). Para actualizar, volver a subir index.html.

### Etapa anterior · Morteros, caída de la infantería y FPS

El usuario pidió medir FPS, artilleros que coloquen su mortero con tiro oblicuo y otra muerte para la infantería. Los artilleros despliegan, disparan en arco con daño en zona y no alcanzan aeronaves. Los caídos se desploman o salen despedidos y se desvanecen.

FPS en la Radeon integrada, 1080p, perfil Realista, 50 a 54 unidades de noche y con lluvia: antes 48,0 (Valle), 55,8 (Cordillera) y 51,0 (Delta). Con nitidez adaptable, 57,3, 58,9 y 57,8, a 0,86 de resolución. En calma, 59,9 a resolución completa. La medición final espera siete segundos a que se estabilice la nitidez y la inicial esperaba dos y medio.

Pasaron las 77 pruebas de npm test y los 24 recorridos de navegador. mortero-check.mjs reúne la secuencia en output/mortero/mortero.jpg. SHA-256 de Jugar.html 786F7C55E30554D83B6531D65C2A74931EE82A4A35459D7B6779BE3E39D344AC.

### Etapa anterior · Rivales que se adaptan y ciclo del día

Los rivales se repliegan cuando van perdiendo, buscan el edificio menos defendido tras un rechazo y contraatacan si Austral pierde su ejército (no en Tranquila). Al caer la capital se reagrupan unos segundos: con hasta 5 s de demora, reconstruir funcionó en 24 de 24 intentos simulados en el Valle, antes 12 de 24. El usuario pidió notar atardecer, noche, amanecer y mediodía: a las 17:30 ya era casi de noche y el amanecer no tenía color. Ahora la luz sigue al reloj.

Sin órdenes, la base del Valle cae a los 644, 454 y 337 s en Tranquila, Normal y Difícil. Con el plan de blindados de la etapa anterior, Normal ganó 24 de 24 y Difícil 19 de 24. Normal quedó más permisivo que antes. Falta contrastarlo con jugadores.

Pasaron las 71 pruebas de npm test y los recorridos de navegador. ciclo-check.mjs reúne doce horas en output/ciclo/ciclo.jpg. SHA-256 de Jugar.html 8AA1035CD523EFD8BEDAC364688872F41110249FB76A83E683D22CF0DBBC4B20.

### Etapa anterior · Dificultad y música al comenzar

Tres niveles desde un botón de la portada: Tranquila, Normal (idéntica a la anterior) y Difícil. Cambian solo el ritmo y el tamaño de los ataques rivales. Sin órdenes, la base del Valle cae a los 460, 315 y 260 s. Con un mismo plan de torretas, armamento y golpes de 10 o 16 blindados, en los tres mapas y cuatro semillas, Normal ganó 23 de 24 partidas y Difícil 15 de 24. Falta contrastarlo con jugadores.

El usuario avisó que no había música al comenzar. Chrome la bloquea hasta el primer clic y el botón decía Silenciar aunque no sonara, de modo que tocarlo la apagaba. Ahora muestra lo que se oye y la enciende. Al iniciar o continuar suena 24 s en vez de 3 o 4, y se corta al pausar.

Pasaron las 67 pruebas de npm test y los recorridos de navegador. Correr audio-check.mjs solo: se cuelga si comparte la máquina con otros. SHA-256 de Jugar.html F914644EE3A53DC810F999BF4BF3C4F95512DC9577115416626C7B0CCE348517.

### Etapa anterior · Guardado automático

La partida se guarda sola en localStorage, una por escenario: cada 20 s, al pausar y al cerrar o recargar. La portada ofrece Continuar partida y muestra los minutos guardados en cada mapa. Una partida nueva no pisa la anterior hasta los 30 s. Se borra al ganar o perder. Una copia dañada o de otra versión se descarta con un aviso en el botón. No se agregaron carteles durante el juego.

Pasaron las 62 pruebas de npm test. guardado.test.js se ejecuta en los tres mapas y comprueba que una partida recuperada evolucione igual que la original, incluidos pasajeros y puentes destruidos. Pasaron guardado-check.mjs y los demás recorridos de navegador. audio-check.mjs se cayó una vez al correr cuatro en paralelo y pasó al repetirlo. Falta probar en un teléfono físico. SHA-256 de Jugar.html 8CA49D6DE2BFB9EBFDB85CF71AC219B0E790A5C479127F3EE448C87712404CB8.

### Etapa anterior · Grito de la central (e46da15)

«¡Fuego en el hoyo!» usa ahora la misma voz argentina de Sound que «¡Defiendan, boludos!». La pausa va después de «Fuego» y se mantiene la continuidad de «en el hoyo» para evitar que la entrada de la vocal suene como una p. Se ajustaron el ritmo y los niveles de la nueva toma de 2,006 s. Se verificó contra 275ef91 que el audio de todas las demás frases quedó idéntico.

Se escuchó la mezcla de Chrome en el segundo ataque. Pasaron dialogo-check.mjs y radio-check.mjs sin conexión. SHA-256 de Jugar.html 7050C09DED723923F277122FF24118B44F8589E059E43ABBBADCD1118BB12451.

### Etapa anterior · Dicción de «¡Fuego en el hoyo!» (275ef91)

Se reemplazó exclusivamente la última línea del banco por una nueva toma de la voz argentina terrestre de Sound. Se recortó la entrada, se ajustaron el ritmo y el volumen de «en el» y se dejó una pausa breve antes de «hoyo». Duración de 1,608 s. Se compararon los 1.431.540 bytes de audio anteriores a la toma con el commit 180f94f. Se conserva intacto «¡Defiendan, boludos!», con la misma duración, posición y mezcla.

Se escuchó la salida del juego durante el segundo ataque en Chrome sin conexión. Pasaron dialogo-check.mjs y radio-check.mjs. Queda comprobar cómo se percibe la frase en los parlantes del jugador. SHA-256 de Jugar.html 68EF01866D9212CD2E59AB247B6E4C9B921D1BC281DB03F6DBFA0EC6E8D12D0B.

### Etapa anterior · Música activada de entrada (180f94f)

Se inicia music/intro_menu.mp3 antes de preparar la escena 3D. El botón Silenciar música funciona incluso antes de que suene y conserva la preferencia al cambiar de mapa dentro de la pestaña. Si el navegador requiere una interacción, se intenta al hacer clic en la portada o al pulsar una tecla. Si la primera interacción es Iniciar partida, la melodía entra a volumen reducido y se desvanece en los primeros 4,2 segundos. El parlante de la partida también corta esa transición. La música no se puede forzar antes del primer gesto si el navegador lo impide.

Pasaron musica-check.mjs con ambas políticas de reproducción, check.mjs sin conexión y el recorrido con client.js. SHA-256 de Jugar.html B3D5BBF43D56C2811ED4749EA815C39824C65C9CCBF09FFCAC5B289BD3C52219.

### Etapa anterior · Resistencia de Austral (962d421)

Antes, destruir el centro cívico eliminaba a todo el equipo y disparaba «Perdimos la capital». Ahora en los tres mapas Austral resiste si tiene al menos una fuente terminada (solar aun de noche) y un ingeniero. Los rivales siguen perdiendo al caer su capital. La IA puede atacar las fuentes, el ingeniero y la obra en curso.

Usar el aviso **Sin capital · Reconstruir gratis** o G y Reconstruir. Marcar un sitio seguro. La obra requiere 18 s de trabajo y no consume recursos. Solo una obra a la vez. Hasta completarla, hay que conservar ambas condiciones. Si se pierde una, se explica el motivo de la derrota y suena la línea final. La radio alterna «¡Defiendan, boludos!» y «¡Fuego en el hoyo!» al empezar cada nuevo grupo de avisos de defensa. La segunda línea se editó a partir de dos tomas de la voz terrestre argentina de Sound.

Pasaron las 59 pruebas de simulación, incluidas diez nuevas en recuperacion.test.js, y los recorridos sin conexión recuperacion-check.mjs, dialogo-check.mjs y radio-check.mjs. En el Valle con semilla 0, el centro cayó a los 306,7 s. Con una orden inmediata hacia (15,46), el ingeniero terminó la obra a los 327,7 s. Sin intervención, la derrota llegó a los 314,8 s al perder el ingeniero. Conviene probar con jugadores si el tiempo para reaccionar alcanza. Capturas en output/dialogo. SHA-256 de Jugar.html C1046B586DFB9DF84A2AD8C88C964FF90FD7CF59F165818A930A126C60EA6FF4.

### Etapa anterior · Alerta de defensa (9c95e6f)

Se reemplazó la frase provisoria mexicana por «¡Defiendan, boludos!» con la voz argentina de la jefa de operaciones de Sound. Edición de dos tomas con ajuste de las terminaciones, ecualización y control de picos. Duración de 2,32 s en voces.wav. Se conserva la ubicación de todas las otras líneas. La alerta omite el chasquido de entrada, usa un filtro más abierto y baja los efectos al 15 % durante el grito. La respuesta en espera tiene margen para entrar después de la frase completa.

Se escuchó la salida mezclada de Chrome durante el ataque a la residencia. Pasaron dialogo-check.mjs, radio-check.mjs y las 49 pruebas de simulación. Verificar el balance en los parlantes del jugador. SHA-256 de Jugar.html DFDE0805D345439A33D67A197EF5E0A9963F7CBD79882A749E672D265BC10133.

### Etapa anterior · Delta del Paraná (8134218)

El tercer nivel se elige en portada, con #delta en la URL o al ganar Paso Cordillerano. El Delta tiene dos islas, tres puentes con 240 PV cada uno y un canal navegable. Un derrumbe elimina las unidades terrestres sobre el agua y obliga a recalcular caminos. El minimapa marca con una cruz los pasos destruidos. No se reconstruyen durante la partida.

K o Lanchas centra la cámara en un transporte fluvial. Hay dos soldados y dos artilleros junto a la primera lancha. Embarcar carga infantería cercana y el indicador muestra las cuatro plazas. Marcar tierra para atracar, luego U para desembarcar. Cada lancha adicional cuesta 90 de metal, 10 de cristal y una plaza. Si no queda ninguna, K compra otra. L conserva las barras de vida. Sólo Austral usa lanchas. Si se pierden los puentes, las dos IA pueden atacar por aire.

La simulación usa rutas distintas por agua y tierra. Se actualizan las mallas, las sombras y las balizas de los cruces. El modelo incluye pasajeros, balanceo, estela y sonido de motor. Jugar.html autónomo con SHA-256 08CE32F67E13930157C5777B165F5F929328A173B1613EFC6A474224DACE0876.

Pasaron 49 pruebas de simulación. Se verificaron los tres escenarios en Chrome sin conexión con check.mjs, cordillera-check.mjs y delta-check.mjs. Se despejaron los árboles altos en las costas para ver a los soldados al desembarcar. Las pruebas del Delta están en delta.test.js y delta-check.mjs. Incluyen reembarque en las dos islas, desembarco en la costa opuesta, compra, derrumbe con una lancha debajo, desvío terrestre y victoria mediante aviación tras perder los tres puentes. Capturas en output/delta. Queda medir el rendimiento en equipos integrados, revisar con jugadores el equilibrio de los ataques aéreos y evaluar desembarcos enemigos.

### Etapa anterior · Paso Cordillerano (f2e64b9)

Se puede elegir entre Valle Patagónico (120 × 120) y Paso Cordillerano (160 × 160) en la portada. Ganar el Valle habilita el botón Siguiente nivel hacia la presentación del Paso. Cada escenario comienza de cero. La música se conserva. SHA-256 de Jugar.html CF1F492D5A433938F0CB400FEBBC7A551A9098EA176BA55C4857278C26037AD1.

El segundo mapa amplía el frente. Entre los puentes extremos hay 112 unidades en vez de 70. Contando las celdas interiores que permite el terreno antes de colocar edificios y recursos, se pasa de 9.328 a 16.364 (+75,4 %). Hay picos nevados, rutas entre montañas, dos capitales rivales separadas al este y 30 yacimientos, 12 cerca de los puentes.

Seleccionar tropas de tierra o camión y pulsar Ruta o J antes de ordenar el movimiento o ataque. Auto, Norte, Centro y Sur cambian el paso preferido para las órdenes siguientes. El minimapa marca la elección. Las órdenes anteriores conservan su propio cruce. La aviación ignora el desvío. El escenario se carga desde el fragmento #cordillera. world.js define dimensiones, bases, relieve y puentes. Se adaptaron navegación, IA, terreno, río, iluminación, cámara, minimapa y ayuda.

Pasaron las 42 pruebas de npm test y los recorridos check.mjs, musica-check.mjs, victory.mjs, cordillera-check.mjs y client.js. Victoria desde la interfaz del Valle y transición al Paso. En la simulación del Paso con semilla 0, los rivales cruzaron por norte, sur y centro. Sin órdenes se perdió a los 314 s y con desarrollo y ataque se ganó a los 268 s. Falta medir FPS y probar el balance con jugadores. Capturas locales en output/cordillera.

### Etapa anterior · Música de presentación (5428d79)

Se integró music/intro_menu.mp3 sin modificar, de 30,77 s, en la portada de Jugar.html. Se repite al 32 % de volumen y se desvanece en 650 ms al iniciar la partida. Si se bloquea el inicio automático, usar el control de música superior derecho. Al ocultar la pestaña se pausa y al volver respeta la pausa manual.

Pasaron musica-check.mjs con dos políticas de reproducción de Chrome, check.mjs y el cliente en modo presentación. El banco de voces y el sonido de la partida siguen separados. SHA-256 de la versión con música: 96DE271D0F6021CCB7E680D0558EF89034527E31A33E430C28D6024960E0FBE9.

### Etapa anterior · Diálogo de defensa de Austral

El tiempo de espera de 15 segundos es individual para cada componente fijo, incluso obras en construcción. Durante tres segundos los impactos en nuevos edificios comparten el llamado de la central y se suman al aviso escrito. La primera unidad propia que dispara al agresor en los cuatro segundos siguientes puede contestar. La radio conserva una intervención pendiente y descarta mensajes vencidos. Se reutilizan las voces existentes. El grito sigue con la toma provisoria mexicana. Queda pendiente el acento rioplatense de esa línea.

Pasaron las 31 pruebas de simulación y los recorridos radio-check.mjs, dialogo-check.mjs y client.js. El primer ataque de prueba alcanzó la residencia y respondió el helicóptero. Captura local en output/dialogo/aviso.jpg. SHA-256 de Jugar.html en esta entrega: 68678B0FA061B9BAAACF946FAEF5097209DBD74E70DF176F9F3A29C2F7F32C0B.

### Etapa anterior · Torretas y aviso de defensa

Sobre la versión d374018 con oficios, clima, artilleros, controles táctiles y vista despejada. El ingeniero (G) puede colocar la nueva torreta doble de alcance 8 o la torre existente de alcance 13. Ambas muestran su radio de cobertura. La alerta «¡Defiendan, boludos!» se activa al recibir daño una estructura propia, con un intervalo global de 15 segundos independiente de las alertas de unidades. Sustituye el disparador anterior de pérdidas en la base. Se reutiliza la toma 35 de voces.wav, sintética mexicana. Queda pendiente el acento argentino de esta línea.

Pasaron las 28 pruebas de simulación, defensa-check.mjs, oficios-check.mjs, radio-check.mjs y el recorrido del cliente. Capturas en output/defensa. SHA-256 de Jugar.html en esta entrega: 87DFDA21FFCCAEF329D6013AE29DF0E92575346D40BE7F55E501A57A74E26409.

### Etapa anterior · Destrucción de vehículos

Los blindados, camiones, vehículos obreros, helicópteros y drones dejan restos durante unos 7 s. Hay explosión, chispas, llamas, humo y sonido espacial de fuego. Las aeronaves caen antes de consumirse. La baja es inmediata para la simulación. Los restos no disparan, no se seleccionan ni obstaculizan el camino. Se reutilizan hasta 12 restos y se oyen hasta 3 fuegos próximos.

Pasaron node fuego-check.mjs en Chrome offline (helicóptero, blindado y camión, pausa y retirada), node audio-check.mjs, node check.mjs y las 11 pruebas de simulación. Capturas locales en output/fuego. Falta medir FPS durante destrucciones simultáneas y ajustar el volumen por escucha en el equipo físico.

### Qué está listo

- El valle tiene tres facciones, economía, generación eléctrica, ciclo día y noche, investigación, combate y tres perfiles gráficos. La IA administra recursos, defiende su base, investiga armas y envía grupos mixtos. Los ataques siguen reglas y horarios previsibles.
- El centro cívico forma mineros, arquitectos, ingenieros, soldados y artilleros. La fábrica necesita un ingeniero para producir vehículos, incluidos los camiones de cuatro plazas. Los pasajeros conservan su vida y ocupan población. Se pierden si cae el camión. Los ingenieros pueden repararlo. Solo el jugador usa transportes.
- Armamento I y II dan un 20 % y un 40 % de daño adicional total respectivamente. Afectan a soldados, vehículos armados, aeronaves, torres y torretas. Son mejoras de daño. Las armas conservan el mismo modelo visual.
- Barras de vida para ambos bandos, progreso separado de la salud y panel de pasajeros. Audio posicional, motores, viento, fauna, actividad industrial, reverberación y radio con 34 frases argentinas y una alerta provisoria con voz mexicana. Los soldados y camiones reutilizan respuestas terrestres.
- Mantener el botón derecho y arrastrar desplaza la cámara sin ordenar movimientos ni cancelar una obra. El umbral es de 6 píxeles.

| Control | Resultado |
|---|---|
| Izquierdo sobre unidad y después en suelo libre | Mover y conservar la selección |
| Arrastre izquierdo / Mayús / Esc | Marco con recuento y resaltado / sumar / cancelar |
| Derecho corto | Orden contextual o cancelar colocación |
| Arrastre derecho / rueda presionada / girar rueda | Desplazar cámara / rotar / acercar o alejar |
| N / B / G / R | Minero / arquitecto / ingeniero / reclutamiento |
| I / T / U | Seleccionar infantería a pie / recorrer camiones / desembarcar |
| Clic derecho en un camión propio con soldados seleccionados | Embarcar hasta completar las plazas |
| L / V | Cambiar modo de barras / ocultar interfaz |

### Verificación y archivos

Al cerrar la versión 5428d79 se repitió `npm.cmd test`. Pasaron 31 de 31 pruebas de simulación. SHA-256 de Jugar.html con música: `96DE271D0F6021CCB7E680D0558EF89034527E31A33E430C28D6024960E0FBE9`. Las verificaciones de navegador se realizaron durante sus respectivas etapas.

Para repetir las pruebas de navegador con Chrome y Playwright, ejecutar con Node los archivos de la segunda columna. Los resultados de cada etapa se detallan más abajo.

| Área | Archivos |
|---|---|
| Partida, reinicio y victoria | `check.mjs`, `victory.mjs` |
| Selección, cámara, embarque y mejoras | `seleccion-check.mjs`, `ataque-check.mjs`, `energia-check.mjs`, `oficios-check.mjs`, `reclutar-check.mjs`, `movil-check.mjs`, `vista-check.mjs`, `camara-check.mjs`, `tropas-check.mjs` |
| Audio y radio | `audio-check.mjs`, `radio-check.mjs`, `dialogo-check.mjs`, `musica-check.mjs` |
| Defensas y destrucción | `defensa-check.mjs`, `fuego-check.mjs` |
| Dificultad con cinco estrategias reproducibles | `balance.mjs` |

La prueba de victoria con 15 blindados y refuerzos ganó. El plan anterior de 13 sin refuerzos no logró conquistar la segunda capital en el tiempo de prueba. El modo `node victory.mjs --historico` conserva ese caso con su aserción de victoria. Ver [pruebas y balance](PRUEBAS.md), [controles](README.md) y [arquitectura](TECNICA.md).

### Qué falta y por dónde seguir

1. **Medir rendimiento de esta edición** en Ryzen 5 5600G con grupos grandes, barras y audio activos. Comparar puente, río y segunda capital. La optimización experimental anterior tuvo regresiones y sigue separada del juego.
2. **Probar dificultad con jugadores** y contrastarla con `balance.mjs`. Sin órdenes, la base resistió unos 5 minutos frente a los 4 min 12 s anteriores. Propuesta aún sin implementar: transporte rival.
3. **Escuchar la mezcla con auriculares y parlantes** durante batallas largas. Revisar claridad de avisos, repetición de respuestas y volumen de motores. Las mediciones digitales no cubren percepción en el equipo físico.
4. **Posibles ampliaciones** pendientes de elegir: más mapas y voces específicas de infantería y transporte.

**Material local fuera de estos commits.** Las comparaciones en `comparativa/anterior/` y `comparativa/ensayo/`, los prototipos y mediciones de `laboratorio/` salvo `combate.mjs`, los ensayos de `rendimiento/` y las capturas en `output/` permanecen en el equipo. Si se quiere reproducir esa investigación en otra máquina, habrá que preservar esos archivos por separado.

## Historial de etapas anteriores
 
- Proyecto nuevo. Three.js y Vite, simulación separada, geometría procedural. Turing trabaja en reglas, Tesla en modelos y Humboldt en terreno.
- Integración terminada. Jugar.html funciona offline. Se revisaron el acercamiento inicial, la maqueta, el laboratorio, el cruce de puentes, la noche y los dos finales.
- Se corrigieron separación, lectura de MW, ubicación de obras y sincronización de pruebas. Se añadió Ahorro en Pausa y un árbol de dos ramas.
- Siete pruebas de simulación aprobadas. Recorridos en Chrome de victoria, derrota y reinicio verificados. Ver PRUEBAS.md.
- Pendientes para una iteración posterior: medir FPS con la GPU real, ajustar aglomeraciones, estudiar persistencia y mapas adicionales.

## Rama realistic-graphics · 20 de diciembre de 2026

Se preservó v0.1-low-poly en main. Primera pasada en la capital, comparación de luz neutra y solar, renovación de los quince prototipos, valle, cruces y perfiles. Segunda pasada guiada por los conceptos de capital y puente tras estudiar Afterlight. Se integraron sondas locales, materiales, reflejos, vegetación, desgaste y alumbrado. El visor permite aislar las sondas. El informe PRUEBAS.md y los registros de comparativa documentan el cierre. Quedan por evaluar batallas largas bajo carga y equipos sin render targets de punto flotante.

## Optimización Realista
Se preservaron las fuentes, el HTML previo y la referencia recompilada en output/perf. El HTML previo difiere de las fuentes en el reflejo del río. Se comparan las fuentes antes y después con el mismo build. Meta de 59 FPS o más, hasta 1 % de intervalos de 33 ms o más y ninguno de 100 ms.
Se verificaron los siete tests de simulación, check.mjs y dos recorridos con el cliente de Playwright. La GPU predominó en el diagnóstico. Se dividieron rocas y vegetación en sectores conservando los atributos compartidos y se reutilizaron trazadores con un máximo de 32 libres. Los 22 estados exportados coincidieron. La comparación exacta de imágenes detecta diferencias de 1 a 24 píxeles por par. El control de referencia contra sí misma dio 16 en puente. La primera medición de mapa con solapamiento se descartó y se repitió en aislamiento.
Cierre. 18 corridas válidas en rendimiento/datos, seis defensas de 900 s y tres ciclos de memoria. Referencia y candidata aprobaron 4/9 cada una. No se integró la candidata por regresiones en combate y diferencias de píxeles. Jugar.html, terrain.js y view.js restaurados a su estado previo. Experimental.html y módulos aislados en rendimiento. Ver rendimiento/INFORME.md. Pendiente aislar las caídas en la segunda base y el costo del río.

Sonido 3D en realistic-graphics. Se integró audio.js con la cámara y los eventos, incluido el tipo de arma en shot. Se regeneró Jugar.html. Pasaron npm test (7), node audio-check.mjs, node check.mjs y el recorrido de client.js en output/audio. La medición se hizo sobre señal digital. Queda la evaluación perceptiva en auriculares.

Ambiente dinámico. Viento, aves, grillos, fábricas, centrales y reverberación compartida por entorno. HTML autónomo regenerado. Pasaron las siete pruebas de simulación, audio-check.mjs y check.mjs con transiciones de fábrica, montaña y río. Captura y estado en output/ambiente. Señal digital verificada en Chrome, sin evaluación auditiva física ni medición de FPS de esta etapa.

Radio argentina. Tres voces ficticias autorizadas en Sound, 34 frases editadas offline en voces.wav y voces.json, mezcla y prioridades en radio.js. Se reemplazó la toma inicial de central por su acento. Pasaron 7 pruebas de simulación, radio-check.mjs (incluye alternancia terrestre/aérea y derrota), audio-check.mjs, check.mjs y client.js con captura en output/radio/prueba. Banco integrado en Jugar.html, advertencia de tamaño esperada. Sin benchmark de FPS en esta etapa.

Infantería y balance en realistic-graphics. Se regeneró Jugar.html. Pasaron 11 pruebas de simulación, tropas-check.mjs, check.mjs, radio-check.mjs, audio-check.mjs, client.js y victoria con 15 blindados y refuerzos. El recorrido histórico de 13 no logra la segunda capital. Resultados y límites en PRUEBAS.md, arnés reproducible en balance.mjs. Pendiente medir FPS con grandes grupos y evaluar dificultad con jugadores.

Controles de selección. El clic izquierdo en suelo libre mueve la selección y la mantiene. El marco ofrece recuento y anillos durante el arrastre. Esc cancela el gesto. Se mantienen órdenes contextuales con clic derecho. Jugar.html regenerado. Pasaron 11 pruebas, check.mjs, tropas-check.mjs y seleccion-check.mjs con traslado individual, marco inverso, llegada de dos blindados y segunda orden.

Cámara con arrastre derecho. Umbral de 6 px para distinguirlo del clic de orden. Conserva rueda, giro central, selección y obra pendiente. HTML autónomo regenerado. Pasaron camara-check.mjs, seleccion-check.mjs, tropas-check.mjs, check.mjs y el cliente con captura en output/camara.

Ataque con clic izquierdo y formación rival. Con tropas armadas seleccionadas, el clic izquierdo sobre un rival ordena atacarlo y conserva la selección. Las tropas rivales forman en campo abierto entre oleadas en lugar de acumularse en la salida de la fábrica. Índigo reúne en (108, 76) porque los puestos centrales volvían su capital casi inexpugnable en la prueba de victoria. fuego-check.mjs espera la caída real de cada unidad en lugar de un segundo fijo. Jugar.html regenerado. Pasaron 12 pruebas de simulación y los controles de navegador.

Ráfagas y corte de energía. Cada arma dispara una ráfaga de balas separadas (burst y gap en sim.js) y descansa. hit es el daño de la ráfaga completa. Sin fuentes, una ciudad queda a oscuras; los rivales no se recuperan. Fuentes y capital a oscuras reciben el triple de daño y el rival espera 90 s para reponer una fuente. En simulación, apagar a Carmín pide de 6 a 8 blindados y tomar su capital de 8 a 9. La vía de la energía gana más lento (615 s contra 345 s con golpes de 10 blindados) y pierde con golpes de 7 a 9.

Oficios y clima. El obrero pasa a minero (solo extrae). El arquitecto construye y repara a martillazos; el ingeniero arma torres y vehículos, y la fábrica no produce sin él. Nadie repara a menos de 15 s del último impacto: sin esa regla, las reparaciones rivales bajaban las victorias del asalto con blindados de 8/8 a 2/8. Con ella quedan en 8/8, y el ejército mixto en 3/8 (antes 5/8). weather.js dibuja la lluvia en un lote y sim.js decide el clima con una semilla que cambia en cada partida (localStorage austral-clima). Pendiente medir FPS con lluvia y escuchar la mezcla en equipo físico.

Claridad y táctil. Artillero, panel de reclutamiento con faltantes (needs/recruit en sim.js), lista de objetivos (targets.js), control táctil en main.js y pantallas chicas en style.css. route() comparaba mal las esquinas y una unidad sobre el borde de un edificio quedaba inmóvil para siempre. También quedaba parado un minero a centímetros del yacimiento. Con ambos arreglos y el ejército rival en tope 10 y oleadas de hasta 7, el asalto simulado gana 20/24 (tanques 8, mixto 7, energía 5); antes 17/24. El usuario probó las dos vistas y eligió la despejada (clase clean en index.html): evitar carteles nuevos. Pendiente probar en teléfonos físicos.

Inicio directo y mineros. Se quitaron la pantalla para entrar y el control de música de la portada: suena siempre ahí y se apaga al empezar. El camión desapareció del juego; en Reclutar su lugar lo ocupa el minero, que trabaja solo (seekOre en sim.js). Las partidas viejas con camiones se convierten al cargar. Las lanchas del Delta siguen igual. Jugar.html y publicar regenerados. Pasaron 78 pruebas de simulación.

## Ocho fases gráficas en realistic-graphics · 27/12/2026

Implementación local sobre 8d71f7c. Se regeneraron Jugar.html y publicar/index.html. Ver INFORME-GRAFICOS.md y output/fases/index.html. Pasaron 152 pruebas de Node y 22 guiones de navegador durante la integración. La prueba de desminado ahora exige la confirmación de éxito para excluir detonaciones causadas por la escolta. El perfil Realista conserva su nitidez y la batalla nocturna de estrés sigue por debajo de 60 FPS. Queda medir sesiones prolongadas y móviles físicos. No sobrescribir las pruebas anteriores de rendimiento/ ni el ZIP histórico.

## Combate, incendio y corriente · 27/12/2026

Blindados inmóviles al detonar. Solo el minero sale despedido entre los vehículos de tierra. El crepitar sigue a las llamas desde 0,18 hasta 5,7 s tras el impacto. La columna pasa a gris y desaparece hacia 13 s. El humo táctico mantiene su duración de juego original.

Se añadieron 13 WAV mono PCM16 a 24 kHz en sonidos/ con tomas de Sound, mezcladas y ecualizadas para el juego. Se empaquetan con Vite y se ubican en estéreo según la cámara. Los originales y el script local de edición están en output/sonidos. La muestra Austral-estereo.wav se renderizó con el mezclador real en OfflineAudioContext. Incluye las nueve armas, una destrucción, fuego y una aproximación al agua. El cauce tiene un espacio propio y busca la orilla más cercana, incluidas las islas del Delta.

Pasaron las 157 pruebas de npm test, explosiones-check, fuego-check, incendios-check, check, radio-check, delta-check y seguridad-check. Se revisaron la secuencia de destrucción, el estado del cliente Playwright y la mezcla de audio. Los tonos de la interfaz se conservan. El HTML funciona sin conexión.
audio-check.mjs pasó también con 14 motores próximos y el cauce reservado. Medición Realista de esta compilación con nitidez 1 en el Valle (output/fases/sonido) de 59,9 FPS en calma y 48,3 FPS en batalla.

## Mineros que excavan y requisitos visibles · 27/12/2026

El minero enviado a terreno libre fuera de la ciudad excava 12 s, descubre un yacimiento y lo explota (digAt, findSite y excavate en sim.js, compartidos con el geólogo). Por su cuenta excava solo si el yacimiento tiene cuatro mineros: con tres, la partida guionada del Delta se perdía en 10 de 10 semillas. El silo y la central están siempre a la vista y needs() nombra el próximo paso. Pasaron 162 pruebas y 37 guiones de navegador.

## Geólogo sin pausas, complejo militar y tormentas · 27/12/2026

El geólogo sale a buscar otra veta a los 2 s de cada hallazgo, con tope de seis por ciudad (maxFinds). Con el tope completo estudia un yacimiento y ahí se extrae un 25 % más. barracks reemplaza a house: forma infantería a 1,5 veces la velocidad del centro. Cada ciudad admite 64 unidades (maxUnits) y las partidas viejas se convierten al cargar. storm.js dibuja rayos y granizo; los charcos salen de groundMarks.js y biomeGround.js. Pasaron 169 pruebas y 38 guiones de navegador. Falta escuchar los truenos y medir la fluidez de la tormenta en un teléfono real.

## Pantalla de carga · 27/12/2026

La portada queda oculta (body.loading) hasta el primer cuadro dibujado; mientras tanto se ve #loader. No es una pantalla para entrar: no espera a nadie. Un toque durante la carga habilita la música en Chrome. carga-check.mjs sirve la página en dos partes y mide sin consultar antes la página, porque Playwright cuenta como un gesto. Falta probar en Safari de iPhone.

## Final con explosión completa y tiro directo · 27/12/2026

Al caer la última capital el cartel espera 5,6 s (finish() en main.js): la torre estalla por tramos, se derrumba y levanta polvo (collapse en wrecks.js). La cámara se acerca si quedó lejos. La derrota sin capital que caiga en ese paso sigue mostrando el cartel al instante. Los trazos de color del tiro directo pasaron a proyectiles (rounds.js). final-check.mjs cubre ambas cosas.

## Mando táctico e IA · 29/12/2026

En realistic-graphics se agregaron Tácticas (Y), cinco distribuciones de destino, patrulla, posición fija, escolta, avance atacando y banderas por edificio. El grupo se reordena al llegar. Cada integrante resuelve obstáculos por separado. Las alertas de esta sesión permiten centrar con T o mandar hasta cuatro combatientes libres. El historial se reinicia al recargar.

Los rivales usan el complejo militar y recurren al centro si hace falta. En Delta esperan al quinto minero. La fuerza usa daño total de ráfaga, tecnología y recarga según energía. Se quitó la orden obsoleta de construir una vivienda de balance.mjs. El ensayo de cruce comprueba explícitamente que los blindados sobrevivan y reciban la orden.

Pasaron 185 pruebas de npm test y las verificaciones de Chrome con check.mjs, movil-check.mjs, mando-check.mjs, guardado-check.mjs y ataque-check.mjs. En balance.mjs normal ganaron asalto preparado y ataque a energía. Jugar.html regenerado. Pendiente probar tácticas con grupos grandes en hardware móvil real.

## Personalidades y estrategia rival · 29/12/2026

En realistic-graphics se completó la fase 2. La portada permite configurar ambos rivales o rotar perfiles automáticamente. main.js llama a setPersonalities al iniciar. Las simulaciones sin esa llamada y las partidas previas conservan IA clásica. La pausa muestra los perfiles efectivos. sim.js gestiona geólogos, observación con memoria de 65 s, elección de unidades, objetivos eléctricos, respuesta a combates y salidas por dos puentes abiertos. Los tiempos de cada perfil están en personalities.

Pasaron 203/203 pruebas de npm test. check.mjs, dificultad-check.mjs y rivales-check.mjs comprobaron el HTML autónomo en Chrome. El barrido de 45 casos combinó cada mapa, nivel y perfil de Carmín con el siguiente perfil para Índigo y Austral pasivo. Nueve casos de Tranquila requirieron ampliar la simulación de 640 a 1600 s. Todos terminaron en derrota del jugador inactivo. Con node balance.mjs normal militarista defensiva ganaron asalto preparado y asalto a la energía. Queda evaluar el equilibrio con jugadores reales y más combinaciones de rivales.

## Fase 3 · Renderizado y cadencia en Realista

Base local 077427f. Se reutilizó el índice de entidades para selección, objetivos de mineros y bajas. Se actualizan las matrices una vez antes de preparar la flota, el reflejo y la cámara principal. Las cargas parciales se limitan a instancias y partículas activas. La interfaz conserva los nodos que siguen mostrando el mismo contenido.

En Chrome con AMD Radeon y Direct3D 11, pantalla de 1920 × 1080, lienzo de 1813 × 1020, nitidez 1 y mapa Valle. Dos pares en orden alternado, cada corrida con 180 cuadros previos y 300 medidos. En calma se obtuvieron 59,9 FPS en las cuatro corridas. En batalla nocturna con lluvia y 58 unidades, base 49,3 y 49,4 FPS frente a candidata 48,6 y 49,3 FPS. El percentil 95 del intervalo fue 33,4 ms en las cuatro batallas. No se demostró una mejora de FPS ni 60 FPS sostenidos en combate. Las mediciones son de callbacks del navegador.

En una corrida separada de render-check.mjs se compararon el estado sin audio y el PNG del lienzo 3D, ambos idénticos en cuatro capturas. Se desactivó AudioContext solo en esa prueba porque el sonido usa aleatoriedad según el reloj real. Con audio activo la imagen del tiro directo variaba incluso entre dos copias de la referencia. Bytes solicitados a bufferSubData en 30 pasos por escena, referencia y candidata, sin contar texturas ni asignaciones iniciales.

| Escena | Base | Fase 3 |
|---|---:|---:|
| Capital | 1318560 | 437280 |
| Río | 1330080 | 448800 |
| Combate | 4228436 | 1594260 |
| Ruinas | 7858680 | 1788972 |

Pruebas locales con npm test (207 aprobadas), check.mjs y mando-check.mjs. Para repetir, colocar los HTML en output/fases/base077427f.html y output/fases/fase3b.html. Correr por separado node fps.mjs valle realista 5 base077427f y node fps.mjs valle realista 5 fase3b. La comparación de imagen se ejecuta con node render-check.mjs output/fases/base077427f.html Jugar.html. Queda medir sesiones largas y aislar el costo de GPU durante el combate.

## Fase 4 · Progresión, partidas e informes

Las unidades armadas de los tres equipos ascienden a los 100, 250 y 500 XP. El primer ascenso da 5 % más daño porque el tiro directo ya acierta. La protección de especialista cubre impactos y explosiones. Partidas ofrece tres espacios manuales y dos copias rotativas además del guardado rápido por escenario, miniaturas, exportación e importación JSON. Al cargar desde pausa se recarga la página para reconstruir el escenario. Estadísticas muestra diez indicadores, gráficos y cronología. Los rivales solo aparecen en el informe al terminar.

En realistic-graphics pasaron 221 pruebas de npm test, progreso-check.mjs, guardado-check.mjs, dificultad-check.mjs, movil-check.mjs, seguridad-check.mjs y check.mjs. Se reanudó una copia auténtica de fase 3 a los 81 segundos con tropas reclutas y registro parcial. Las pruebas móviles fueron emuladas. Queda medir el rendimiento de partidas largas con esta versión y el efecto de los ascensos en el equilibrio.

## Fase 5 · Campaña, diplomacia, espionaje y ciudades

Las tres misiones usan los mapas existentes y fijan personalidades por escenario. El registro local conserva mejores tiempos y desbloqueos. La partida conserva el objetivo, los segundos de control, las treguas, los plazos de comercio y los informes. Las partidas sin misión siguen siendo libres. Operaciones se abre con O o el globo y pausa la simulación. Los centros cívicos de los tres equipos cambian de arquitectura al completar edificios y tecnologías.

Pasaron las 241 pruebas de npm test y las cinco pruebas específicas de campaña incluidas en ese total. Se compiló el HTML y se verificó que Jugar.html y publicar/index.html tienen el mismo hash. En Chrome, fase5-check.mjs probó el menú, la diplomacia, el espionaje, una metrópolis, la victoria por recursos y el salto a la Cordillera. Se usaron partidas preparadas para la tecnología y la victoria. Se revisaron las capturas en output/fase5. También pasaron movil-check.mjs, check.mjs y guardado-check.mjs. El cliente de juego ejecutó una partida libre. No se midió el balance de tres misiones jugadas de principio a fin ni los FPS en sesiones largas.

## Fase 6 · Defensa del centro cívico

La destrucción del centro cívico de Austral decide la derrota en ese mismo paso, incluso si se cumple la misión o caen las dos capitales rivales. Durante la explosión final se bloquean las órdenes y se conserva el ejército superviviente para el informe. Se retiró la reconstrucción de la capital. Las partidas anteriores requieren una capital terminada y con vida. El botón Base muestra una barra de salud, amarilla al 60 % y roja al 25 %.

Pasaron 242 pruebas de npm test, 18 combinaciones de mapa, dificultad y modo, y las verificaciones de Chrome con recuperacion-check.mjs, check.mjs, guardado-check.mjs y progreso-check.mjs. Se revisaron la captura del cliente de juego y el final de campaña en pantalla móvil emulada. Jugar.html y publicar/index.html tienen el mismo hash.

## Música de presentación y acceso desde Codex

El enlace directo a Jugar.html abre una vista que puede requerir interacción antes de reproducir audio. La acción Jugar con música definida en .codex/environments/environment.toml ejecuta Jugar.cmd en Windows, con el perfil separado de Chrome o Edge. Se ejecutó el comando y se observó ♫ en el título de la ventana de Chrome, indicador que solo aparece al avanzar el audio. No se verificó la aparición de la acción en la barra de Codex.

Se eliminó el aviso fijo de tocar la pantalla. La portada tiene un parlante independiente para silenciar y un indicador amarillo de bloqueo. Pasaron musica-check.mjs y fase5-check.mjs. En Chrome con reproducción automática habilitada se midieron 4,97 segundos de avance sin activación de usuario. Con la política restrictiva se verificó el bloqueo y el inicio al interactuar. La pista queda pausada y a volumen cero en partida libre, al continuar y en campaña, incluido el cambio de mapa. El cliente de juego confirmó el inicio de la partida.

## Torre de alarma y radio argentina
Cada ciudad nueva arranca con una torre con cuatro altavoces y baliza roja. En partidas antiguas se puede construir con G → Alarma. El último impacto enemigo en el centro cívico mantiene la alarma por seis segundos. Derribar la torre corta el sonido y conserva la radio. La central agrega 16 mensajes de Sound con cuatro variantes por situación. Umbral crítico del 30 % y recordatorio cada 15 s.
Pasaron 245 pruebas de Node, audio-check, radio-check, dialogo-check y siren-check en Chrome. Se verificó la mezcla con OfflineAudioContext y se regeneraron ambos HTML. Capturas y mezcla local en output/alarma/. Queda evaluar la frecuencia de avisos en partidas largas.

## Operación Alerta Roja
Se incorporaron 24 locuciones adicionales de Sound al banco, ahora de 76 clips. La prealerta depende de visibilidad y treguas. La sirena se acelera al 30 % de vida. El indicador permite centrar la base y el minimapa muestra el nivel. La baliza tiene reflejo local sin sombras. Reforzar anuncia el envío confirmado y la defensa responde al disparar al agresor.
Pasaron las 248 pruebas, audio-check, radio-check, dialogo-check y siren-check. Se revisó la vista en Chrome de escritorio y a 390×844 y 844×390. La demo Radio-Austral.wav usa el mezclador offline con una secuencia programada. No se midieron FPS sostenidos ni se probó en teléfonos físicos.

## Hackeo de mando
Operaciones permite desviar hasta cuatro tropas detectadas de Carmín contra Índigo o viceversa. Requiere laboratorio, Automatización, informe vigente y ambos rivales sin tregua. El minimapa marca las unidades visibles y su objetivo. Se probó combate en ambos sentidos en los tres mapas, cancelación, recarga y guardado. Pasaron 251 pruebas Node, hack-check.mjs en Chrome offline y el arranque del cliente de juego. Capturas en output/hack/. Pendiente ajustar el costo con partidas largas si hace falta.

## Pampa Abierta y ofensivas
Mapa libre #pampa de 180 × 180 con cinco puentes, 28 depósitos extra, cámara hasta 99 y guardado propio. La IA conserva el último plan, penaliza puentes defendidos o repetidos, varía el blanco según sus contactos y decide entre avance directo, flanqueo y dos columnas. Las partidas clásicas sin perfil en los mapas anteriores mantienen su comportamiento.
Verificados los cinco pasos en ambos sentidos, dos frentes en cuatro escenarios y continuidad al guardar. Pasaron 261 pruebas Node, pampa-check.mjs en Chrome offline y cliente de juego. En tres partidas simuladas sin intervención se observaron entre uno y cuatro cruces distintos por partida antes de caer Austral. Capturas en output/pampa. Falta medir rendimiento sostenido y equilibrio con jugador humano.

## Lanzador Tomahawk
Blindado de la fábrica, 320 de metal y 180 de cristal, requiere Armamento II. Misil guiado de alcance 18 que usa shells con kind:'tomahawk' y corrige el rumbo en guide(). Daña en zona a la altura del blanco, con ventaja contra edificios y aeronaves (cruiseRules). tomahawk.js dibuja vuelo y explosión. Los rivales con personalidad mantienen hasta launchers según la dificultad; las partidas clásicas no lo fabrican.
Pasaron 269 pruebas Node y nueve verificaciones en Chrome, entre ellas tomahawk-check.mjs. Capturas en output/tomahawk. Falta ajustar el equilibrio con partidas completas y medir FPS con muchos lanzadores.
