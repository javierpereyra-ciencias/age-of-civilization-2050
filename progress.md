Original prompt: Desarrollá un videojuego de estrategia en tiempo real (RTS) tridimensional llamado «Age of Civilization: 2050», inspirado en las mecánicas de Age of Empires, pero ambientado en una civilización moderna con evolución tecnológica hacia el futuro.
Alcance solicitado: terreno, edificios y vehículos originales, economía y cuatro energías, investigación e IA, selección y navegación, combate, minimapa, cámara, día/noche, sonido, cinemática e interfaz en castellano. Probar e iterar, entregar código, instrucciones, documentación e informe para Ryzen 5 5600G.
 
- Proyecto nuevo. Three.js y Vite, simulación separada, geometría procedural. Turing trabaja en reglas, Tesla en modelos y Humboldt en terreno.
- Integración terminada. Jugar.html funciona offline. Se revisaron el acercamiento inicial, la maqueta, el laboratorio, el cruce de puentes, la noche y los dos finales.
- Se corrigieron separación, lectura de MW, ubicación de obras y sincronización de pruebas. Se añadió Ahorro en Pausa y un árbol de dos ramas.
- Siete pruebas de simulación aprobadas. Recorridos en Chrome de victoria, derrota y reinicio verificados. Ver PRUEBAS.md.
- Pendientes para una iteración posterior: medir FPS con la GPU real, ajustar aglomeraciones, estudiar persistencia y mapas adicionales.

## Rama realistic-graphics · 20 de diciembre de 2026

Se preservó v0.1-low-poly en main. Primera pasada en la capital, comparación de luz neutra y solar, renovación de los quince prototipos, valle, cruces y perfiles. Segunda pasada guiada por los conceptos de capital y puente tras estudiar Afterlight. Se integraron sondas locales, materiales, reflejos, vegetación, desgaste y alumbrado. El visor permite aislar las sondas. El informe PRUEBAS.md y los registros de comparativa documentan el cierre. Quedan por evaluar batallas largas bajo carga y equipos sin render targets de punto flotante.
