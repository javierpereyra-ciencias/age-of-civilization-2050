# Informe de pruebas · 14 de diciembre de 2026

Se ejecutó el juego en Chrome de escritorio automatizado con Playwright. Se inspeccionaron renders WebGL en desarrollo y del archivo local Jugar.html. Se aceleraron los tiempos de espera de la simulación. Las unidades y las estructuras se controlaron con clics, teclado y minimapa en los recorridos de interfaz.

## Resultados finales

| Comprobación | Resultado |
|---|---|
| npm.cmd run build | Compilación correcta. HTML autónomo de 854 282 bytes con licencias |
| npm.cmd test | [7 aprobadas de 7](output/reglas.txt) |
| npm.cmd run check | [Recorrido completo](output/navegador.txt) y [repetición](output/repeticion.txt) sin excepciones, errores de consola ni peticiones HTTP o HTTPS |
| npm.cmd run victory | [Victoria por interfaz](output/victoria.txt) tras eliminar las dos capitales rivales |
| Cliente de develop-web-game | Secuencia de flecha izquierda y espacio. [Captura](output/final/shot-0.png) y [estado](output/final/state-0.json) de la partida en curso |

Las siete pruebas de lógica cubren economía, obra e investigación, cruce grupal y detención, derrota por inacción, victoria mediante órdenes públicas, colas y reparación, agotamiento de recursos y generación hídrica y nuclear. También se verificó que la energía solar llegue a cero de noche.

En la prueba general de navegador se produjo un obrero, se colocó un laboratorio, se investigó Automatización y se produjo un dron. Se comprobaron pausa, cambio de calidad, ayuda, selección por arrastre, recuperación de grupo, cámara, cruce, combate, derrota y reinicio. La prueba de victoria amplió la ciudad con una torre, una residencia y un parque eólico. Produjo blindados y envió al ejército contra ambas capitales. Ambos recorridos usaron 1366 × 768. Se volvió a capturar la portada después de la animación de entrada.

## Evidencia visual

[Introducción](output/intro.jpg) · [Partida](output/game.jpg) · [Obrero](output/worker.jpg) · [Construcción](output/ghost.jpg) · [Investigación](output/lab.jpg) · [Cruce](output/bridge.jpg) · [Batalla](output/battle.jpg) · [Noche](output/night.jpg) · [Derrota](output/end.jpg) · [Victoria](output/victory.jpg)

## Iteraciones y límites

- La prueba de zoom dirigía la rueda al minimapa. Se corrigió el destino del puntero y se comprobó el aumento de distancia sobre el escenario. También se sincronizó el clic de fábrica después de recentrar la cámara y se ajustó una posición ocupada en la prueba de construcción.
- Se añadió separación suave de unidades, se impidió edificar en el centro de los puentes y se corrigió el indicador de generación para mostrar el aporte actual de cada central. Las unidades aún pueden solaparse en aglomeraciones. La vegetación es decorativa.
- El cliente de la habilidad se ejecutó con una copia adaptada para usar Chrome y lanzar Vite en el mismo proceso. Los recorridos reproducibles del proyecto son check.mjs y victory.mjs. La duración de las acciones de navegador puede variar con el rendimiento del equipo.
- El modo sin ventana permite comprobar renderizado y controles. No se certificaron FPS, temperatura ni consumo en la GPU física del Ryzen 5 5600G. No se verificaron la calidad auditiva en parlantes, equipos táctiles ni otros navegadores.
- Esta versión ofrece un escenario individual con dos rivales, sin guardado, campaña ni multijugador.
