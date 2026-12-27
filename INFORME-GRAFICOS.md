# Proyecto Austral · Informe de mejoras gráficas

Rama local `realistic-graphics` sobre `8d71f7c`. El HTML de escritorio y la copia local para alojamiento coinciden con la versión de la última medición. La [galería local](output/fases/index.html) incluye 14 capturas de pruebas.

## Cambios y controles

1. Se corrigieron los avisos de minas ajenas, la detección por previsualización de obra, la ayuda del misil, el límite visual de zonas radiactivas y la comprobación del terreno al saltar y al aterrizar.
2. El terreno y las calles comparten un mapa de huellas, quemaduras y cráteres. La humedad aumenta con la lluvia y disminuye cuando despeja. Se modificaron también las orillas, los reflejos, la vegetación y los estratos de roca.
3. El material de vehículos y edificios incluye normales, rugosidad, juntas, desgaste y metal expuesto. Las texturas se generan localmente. El filtrado por distancia usa mipmaps y conserva la geometría.
4. Los impactos combinan partículas, chispas, polvo, restos metálicos, marcas y humo desplazado por el viento. Se reutilizan fogonazos y trazadores.
5. Una capa baja de niebla acompaña el viento con mayor densidad junto al cauce. La visibilidad táctica sigue dependiendo de la simulación. La sombra de contacto acompaña la orientación del chasis.
6. Las centrales tienen vapor, balizas y deterioro independiente. El misil muestra el gradiente de daño, destello, condensación, onda y hongo. Cada zona activa conserva perímetro y reloj aunque se limite el polvo.
7. Seleccioná al ingeniero con **G** y hacé clic en una mina rival descubierta. Esperá tres segundos desde que llegue. El progreso se conserva al guardar. Los paracaídas oscilan, derivan y se pliegan al tocar tierra.
8. Se conservaron los índices de las mallas y se agruparon los vehículos por pieza. Al superar la capacidad del lote, las piezas adicionales se dibujan individualmente. Realista y Cinematográfico mantienen la nitidez completa del perfil. Rendimiento mantiene su ajuste automático.

## Medición de rendimiento

AMD Ryzen 5 5600G con Radeon integrada, Chrome con ANGLE y Direct3D 11. Ventana de 1920 × 1080, lienzo interno de 1813 × 1020 por el límite original de 1,85 millones de píxeles en Realista. Nitidez 1. Mapa Valle. Se midieron 720 intervalos reales por escena después de 180 cuadros de preparación. El reloj simulado avanzó a paso fijo para comparar igual cantidad de acción. La batalla de estrés comienza con dos ejércitos de 58 unidades en total, de noche y bajo lluvia. Quedaron 55 al terminar la muestra.

| Versión en orden de medición | Calma FPS | Batalla FPS | CPU mediana en batalla | Cuadros de 33 ms o más |
|---|---:|---:|---:|---:|
| Original | 59,9 | 47,8 | 5,5 ms | 24,7 % |
| Primera integración | 59,9 | 45,3 | 5,6 ms | 31,5 % |
| Agrupación de flota | 59,9 | 48,0 | 4,5 ms | 24,6 % |
| Final | 59,9 | 48,4 | 4,5 ms | 23,3 % |
| Original repetido | 59,9 | 49,2 | 4,7 ms | 20,3 % |

La versión final queda dentro de la variación de ambas referencias. La medición no demuestra una ganancia sostenida de FPS. En la batalla final el percentil 95 fue 33,4 ms y el máximo 50 ms. No se alcanzaron 60 FPS estables en esa carga. Se excluyeron las primeras mediciones simultáneas. Los datos individuales están en output/fases, en las carpetas antes, piloto, flota, final y control.

## Validación y límites

Pasaron las 152 pruebas de `npm test`. Durante la integración se ejecutaron 22 guiones de navegador, incluidos los tres mapas, controles móviles emulados, ataque, defensa, guardado, seguridad sin red, desminado, humo, neblina, misil, descontaminación y efectos. Las listas están en output/fases/integracion.log y final.log, más materiales-check.mjs para los tres perfiles. Se revisaron capturas y se usó el cliente Playwright de la guía con Chrome instalado. Vite avisa por el tamaño del paquete autónomo, que incluye todos los recursos para funcionar sin red.

Los cráteres son relieve visual y no cambian rutas. Las marcas temporales no se guardan. La deriva y el humo son aproximaciones para el juego. Las pruebas de FPS son muestras cortas del Valle. Quedan fuera de la medición las partidas prolongadas y los teléfonos físicos.

Para repetir la prueba fija desde PowerShell, con los navegadores de otras pruebas cerrados y desde la raíz del proyecto, ejecutá los siguientes comandos.

```powershell
New-Item -ItemType Directory -Force output/fases
Copy-Item Jugar.html output/fases/repeticion.html
node fps.mjs valle realista 12 repeticion
```
