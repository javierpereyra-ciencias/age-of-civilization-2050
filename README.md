# Age of Civilization: 2050

## Empezar a jugar

Abrí **Jugar.html** con doble clic en Chrome o Edge de escritorio, con WebGL 2 y aceleración gráfica. Incluye el juego, las fuentes y las licencias. Funciona sin instalar Node, iniciar un servidor o conectarse a internet. Usá teclado y mouse. La cámara inicial recorre el valle mientras elegís si iniciar o consultar la ayuda.

Esta edición experimental inicia en **Realista**. Pulsá **P** y hacé clic en **Gráficos** para alternar entre Realista, Cinematográfico y Rendimiento. Volvé a pulsar P para jugar. Para una GPU integrada empezá con 1280 × 720. El sonido se activa al iniciar y podés silenciarlo con el parlante.

Abrí [el comparador local](comparativa/index.html) para contrastar las imágenes conceptuales con el juego o elegir Original y Realista en los desplegables. Consultá [Computación gráfica](COMPUTACION_GRAFICA.md) para estudiar el motor. El ZIP histórico Age-of-Civilization-2050.zip del repositorio pertenece a la primera etapa.

## Valle Patagónico

Dirigís Austral, la ciudad turquesa. Carmín e Índigo se expanden al otro lado del río. Para ganar, eliminá los dos centros cívicos rivales antes de que caiga el tuyo. El mapa está visible desde el inicio y la partida se juega en una sesión. Recargar o elegir Nueva partida reinicia el escenario.

1. Tus tres obreros ya extraen metal y cristal. Encargá dos más en el centro cívico. Seleccionalos al salir y hacé clic derecho en un yacimiento.
2. Con **B**, elegí un obrero. Seleccioná un edificio y buscá un terreno donde su silueta se vea verde. Hacé clic para iniciar la obra. Si el obrero recibe otra orden, la construcción se interrumpe. Podés reanudarla con cualquier obrero mediante clic derecho, o sumar varios a la misma obra.
3. Expandí la población con residencias y protegé el acceso a la ciudad. Revisá el rayo de la barra superior. El primer número es el consumo y el segundo, la generación. Cada día dura cuatro minutos. Reservá energía para la noche.
4. Construí un laboratorio y elegí entre mejorar el suministro o automatizar la extracción. Pasá el puntero por los botones para conocer costos, duración y requisitos.
5. Producí vehículos en la fábrica. Formá grupos y hacé clic derecho sobre una unidad o edificio rival para atacarlo. Las unidades terrestres buscan los puentes, las aéreas cruzan directamente. Un clic derecho sobre el suelo ordena traslado. En reposo las unidades militares responden automáticamente a amenazas cercanas.

## Controles

| Entrada | Acción |
|---|---|
| Clic izquierdo / arrastre | Selección individual / marco de selección |
| Mayús + selección | Sumar unidades propias |
| Clic derecho | Mover, atacar, recolectar, construir o reparar según el destino |
| Clic izquierdo o derecho en el minimapa | Centrar la vista o dar una orden |
| WASD o flechas | Desplazar la cámara |
| Q y E o arrastre con el botón central | Girar |
| Rueda sobre el terreno | Acercar o alejar |
| Espacio / B / M | Centro cívico / alternar obreros / ejército |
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
npm.cmd run build
npm.cmd run check
npm.cmd run victory
~~~

El servidor de desarrollo muestra la dirección en la terminal. Usá otra terminal para las pruebas o detenelo con Ctrl+C. La compilación genera Jugar.html y una versión web en dist. Las dos pruebas de navegador requieren Chrome instalado y usan la última compilación. Los archivos de salida de esas pruebas quedan en output.

Consultá [la documentación técnica](TECNICA.md) y [el informe de pruebas](PRUEBAS.md).
