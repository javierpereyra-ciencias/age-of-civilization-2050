# Computación gráfica de una ciudad de 2050

**Laboratorio para secundaria avanzada y universidad · Rama realistic-graphics**

Abrí [el visor de capturas](comparativa/index.html). Elegí **Noche** y desplazá la división por las ventanas de la torre y el asfalto. En esa imagen conviven cuatro fenómenos que el motor resuelve por separado. Las ventanas emiten luz, el vidrio refleja el ambiente, los postes dejan manchas de luz sobre la calle y la cámara simula un leve resplandor. Distinguirlos es la clave para decidir en qué gastar tiempo de cálculo.

## Del estudio de Afterlight a Proyecto Austral

En [el relato técnico de Thomas Ricouard sobre Afterlight](https://developers.openai.com/blog/building-afterlight-with-astra) hay tres decisiones que conviene analizar por separado.

1. **De la imagen al espacio.** Una referencia generada orientó la escala de la piscina, las aberturas y el recorrido de la luz. El modelado por código permitió volver al mismo lugar y comprobar el resultado desde otros ángulos. Para el esmalte se separó el color base de las juntas, el desgaste y los brillos. Una franja luminosa pintada en el color base quedaría pegada al azulejo al desplazar la cámara. La normal, la rugosidad y la dirección del observador permiten recalcularla en GLSL.
2. **Qué se calcula antes de jugar.** En la piscina original un trazador en C++ sobre CPU partía de puntos de superficie. Al encontrar otra superficie comprobaba su exposición al sol y sumaba una contribución dependiente del ángulo y el color. Al promediar 768 muestras por texel con hasta cinco rebotes se reducía el ruido de la integración por Monte Carlo. Guardar cielo directo y rebotes por separado en mapas de luz permitía examinarlos de forma independiente. Una grilla de sondas atendía objetos sin mapa propio. El sol fijo permitía reutilizar las sombras.
3. **Qué cambia en cada vista.** Los shaders combinaban ese precálculo con las propiedades de los materiales. Los reflejos usaban sondas y, en charcos, una cámara reflejada. La linterna introdujo otra vista que encontraba superficies iluminadas, estimaba su aporte como emisores secundarios y actualizaba una grilla local en GPU. Era importante detectar las paredes interpuestas para evitar fugas de luz.

En Austral una sombra impresa sobre el suelo a mediodía seguiría allí de noche o después de demoler el edificio. Por eso elegimos rasterización WebGL 2, sol móvil y una transferencia difusa local que se puede volver a calcular. Vite empaqueta Three.js y el código propio. JavaScript genera geometría y mapas, GLSL evalúa la respuesta por fragmento y Playwright vuelve al mismo encuadre. El juego funciona desde archivo y prescinde de un compilador C++, un servidor y una etapa externa de horneado.

### Dos referencias y un control

Usamos las capturas de la primera pasada del motor como guía de composición para generar dos imágenes conceptuales. Guardamos esa pasada como **Antes del concepto**. Al alternarla con **Realista** en [el visor](comparativa/index.html) se pueden rastrear las siguientes decisiones.

| Referencia | Diferencia encontrada | Cambio en el motor | Diferencia pendiente |
|---|---|---|---|
| [Capital](comparativa/conceptos/capital.png) | El vidrio uniforme y la luz difusa aplanaban el conjunto | Sol lateral cálido, jardín en terrazas, antenas, pátina, helipuerto y una panorámica sintética de bosque de 1024 × 256 que varía con la dirección reflejada | La fachada no refleja los vehículos reales. Se distinguen los planos vegetales al acercarse |
| [Cruce del río](comparativa/conceptos/puente.png) | Las márgenes y el asfalto tenían poca variación local | Lecho de cantos, crestas más definidas, juntas y desgaste, grava y pastizal seco con un mapa propio de 512² | Las piedras de fondo carecen de volumen individual y la transición del tablero al ripio sigue siendo abrupta |

Los PNG son referencias de dirección artística y quedan fuera del HTML jugable. Al generar las imágenes cambiaron algunos contornos y proporciones. Comparar píxel por píxel penalizaría incluso dos texturas igualmente convincentes con piedras en distintas posiciones. El [informe](PRUEBAS.md) separa la comparación cromática por zonas de la inspección de forma y movimiento.

## 1. De una escena a una imagen

El estado del juego se calcula en [sim.js](sim.js) a intervalos de 0,05 s. [world.js](world.js) define dónde se puede transitar. Los módulos visuales leen ese estado. Una corriente en el río, el viento en una rama o las luces de un edificio pueden cambiar sin alterar el algoritmo de búsqueda de caminos, la economía o el reloj solar. En [view.js](view.js) las entidades conservan su identificador y el motor reutiliza sus mallas.

Una cámara en perspectiva transforma cada vértice de coordenadas locales a coordenadas homogéneas mediante

$$p_{clip}=P\,V\,M\,(x,y,z,1)^T.$$

M lleva el punto al mundo, V expresa ese mundo desde el observador y P determina la perspectiva. Al dividir por la cuarta coordenada se obtiene una posición normalizada. Para un campo vertical de 39°, un objeto frontal de altura H a profundidad z ocupa aproximadamente $H N/(2z\tan(19,5°))$ píxeles en una imagen de N filas. A 720 filas y z = 39, una unidad representa unos 26 píxeles. Una pequeña junta de 0,01 unidades sería subpíxel. Por eso reservamos triángulos para siluetas y texturas para juntas y variaciones de superficie.

El recorrido de un fotograma es el siguiente.

1. JavaScript prepara transformaciones, paleta, estado de las luces y cámara.
2. Un shader de vértices desplaza ramas y agua. El rasterizador encuentra los fragmentos cubiertos por cada triángulo.
3. La prueba de profundidad decide qué superficies quedan a la vista. El shader de fragmentos evalúa materiales, sombras y atmósfera.
4. Realista y Cinematográfico, con soporte de punto flotante, conservan una imagen intermedia con radiancias superiores a uno. Una segunda etapa aproxima oclusión y dispersión óptica. La salida final es sRGB para pantalla convencional.
5. El navegador compone el minimapa y la interfaz por separado para preservar la legibilidad de los números.

## 2. La física de los materiales

### Luz incidente, reflejada y emitida

Una forma de la ecuación de renderizado para superficies opacas es

$$L_o(x,\omega_o)=L_e(x,\omega_o)+\int_{\Omega^+} f_r(x,\omega_i,\omega_o)L_i(x,\omega_i)\max(0,n\cdot\omega_i)\,d\omega_i.$$

La radiancia saliente combina emisión propia y luz reflejada. El producto escalar proyecta el área iluminada. Si una superficie recibe el sol a 60° respecto de su normal, ese factor vale 0,5. Esto explica por qué una misma pintura cambia al girar una fachada. La producción fotovoltaica de la partida sigue su curva de balance original y no integra las normales de cada panel.

El término especular de un modelo de microfacetas suele escribirse

$$f_s=\frac{D(h)\,G(l,v)\,F(v,h)}{4(n\cdot l)(n\cdot v)},\qquad h=\frac{l+v}{\|l+v\|}.$$

D mide la distribución de orientaciones microscópicas, G aproxima el ocultamiento entre ellas y F describe la reflectancia de Fresnel. Tres materiales igualmente grises pueden producir imágenes distintas. Un vidrio pulido conserva reflejos definidos. Una chapa cepillada los ensancha. El hormigón reparte mucha luz en la componente difusa. Véase [PBRT, teoría de microfacetas](https://pbr-book.org/4ed/Reflection_Models/Roughness_Using_Microfacet_Theory).

### Cómo se emplea en este juego

[models.js](models.js) construye las fachadas mediante secciones de planta achaflanada conectadas entre pisos. Las torres de refrigeración surgen de girar un perfil de radios variables en torno a un eje. Los vehículos tienen grupos móviles separados para ejes y rotores. Los afloramientos de mineral se fracturan mediante perturbaciones reproducibles. Los prototipos comparten geometría, mientras que cada instancia conserva su posición y animación.

[archSurface.js](archSurface.js) extiende [MeshStandardMaterial](https://threejs.org/docs/pages/MeshStandardMaterial.html). Un atributo de cuatro componentes conserva rugosidad, metalicidad, familia de superficie y peso de pátina. Se utiliza interpolación plana para que el código de familia no se convierta en un valor fraccionario al rasterizar. Un atlas procedural de 256 × 256 guarda pátina, paños de vidrio, celdas solares y ocupación de oficinas en canales separados. Este último canal controla la emisión nocturna. Los colores de equipo quedan en franjas pequeñas. Los coeficientes son decisiones artísticas, sin calibración de laboratorio.

La [Pearl River Tower de SOM](https://www.som.com/projects/pearl-river-tower/) orientó el estudio de envolventes de vidrio. De la [dirección artística de Anno 1800](https://news.ubisoft.com/en-us/article/69SwK8nqv5rDUdEzqbNt6h/create-the-unknown-how-anno-1800-put-a-creative-spin-on-the-industrial-revolution) tomamos la pregunta de cómo reconocer una función a distancia. La fábrica tiene cubierta dentada, la residencia terrazas y el centro cívico una torre escalonada. Las formas del juego se generaron desde cero.

## 3. El valle como función matemática

[terrain.js](terrain.js) usa una malla indexada. La parte central tiene paso nominal de 0,625 unidades y el exterior emplea muestras más separadas. Una semilla fija evita que la distribución de la vegetación cambie durante las comparaciones. El gradiente visual entre bosque y claros tiene como referencia la [descripción del Parque Nacional Nahuel Huapi](https://www.argentina.gob.ar/parquesnacionales/regionpatagonia/parque-nacional-nahuel-huapi/ficha-del-area-protegida).

En [biomeGround.js](biomeGround.js), el ruido de valores interpola esquinas pseudoaleatorias mediante $s(t)=3t^2-2t^3$. Su derivada se anula en los extremos y suaviza la unión entre celdas. La textura del suelo suma seis escalas

$$h(u,v)=\sum_{i=0}^{5}0,37\,(0,71)^i\,N_i(8\cdot2^i u,8\cdot2^i v).$$

El archivo usa punto decimal. Duplicar la frecuencia divide por dos el tamaño del detalle. Se precalculan pendientes con diferencias centrales, proporcionales a $h(x+1)-h(x-1)$. Se guardan dos gradientes con la altura y el grano en una textura de 512 × 512. En el fragmento se perturba la normal. Esto cambia la luz sobre la roca, mientras el relieve geométrico conserva el contorno. La nieve depende de altura, ruido y pendiente, de modo que una pared empinada muestra más roca expuesta.

[biomeCanopy.js](biomeCanopy.js) dibuja un atlas vegetal de 512 × 512 y recorta el fondo por alfa. La raíz queda fija y una amplitud por vértice permite que oscilen las puntas. Dos ondas con frecuencias distintas y desfase espacial evitan que todo el bosque se incline al unísono. El bosque es decorativo y se despeja bajo nuevas construcciones.

Las huellas de ripio surgen de la distancia mínima a segmentos. Para el punto p y el segmento ab, calculamos $t=\operatorname{clamp}((p-a)\cdot(b-a)/\|b-a\|^2,0,1)$ y medimos $\|p-a-t(b-a)\|$. Las rodadas se concentran a ambos lados del eje. En [district.js](district.js) la calzada urbana usa curvas, marcas viales y dos mapas de 1024 × 1024 generados en memoria. Las calles pertenecen al escenario inicial y no se extienden automáticamente al construir.

## 4. Agua, puentes y energía

[river.js](river.js) superpone ondas geométricas y cuatro muestras animadas de un campo periódico de 256 × 256. Las pendientes desplazan la lectura de una textura del fondo de 512² con 14 800 elipses irregulares. La combinación de escalas evita tener que modelar cada ola con triángulos. Para el agua se eligió un índice de refracción aproximado de 1,333. Desde el aire, con incidencia normal, la reflectancia dieléctrica ideal es

$$F_0=\left(\frac{1,333-1}{1,333+1}\right)^2\simeq0,0204.$$

La fracción reflejada crece al mirar en dirección rasante. La atenuación en el agua se aproxima por canal con $T_c=\exp(-\sigma_c d)$. En el shader, los coeficientes son 1,5 para rojo, 0,91 para verde y 0,98 para azul. Con profundidad visual unitaria se transmite aproximadamente el 22 %, 40 % y 38 % respectivamente. La distancia a la orilla aproxima d en unidades del juego. El cauce combina esto con espuma, sombras y una máscara de reflejo del tablero. El resultado omite la refracción exacta de las mallas sumergidas y los reflejos de móviles.

Referencias de trabajo para las ondas y la atenuación fueron [GPU Gems, simulación del agua](https://developer.nvidia.com/gpugems/gpugems/part-i-natural-effects/chapter-1-effective-water-simulation-physical-models) y [PBRT, transmitancia](https://pbr-book.org/4ed/Volume_Scattering/Transmittance).

[industry.js](industry.js) orienta la salida hidroeléctrica hacia el río. El vapor se representa con puntos de tamaño proyectado inversamente proporcional a la distancia, desplazamiento lateral creciente y opacidad decreciente con la edad. Es una representación visual del penacho. No hay una simulación termodinámica.

## 5. Iluminación, sombras y cámara

[Afterlight y su desarrollo en navegador](https://developers.openai.com/blog/building-afterlight-with-astra) motivaron el estudio de cómo separar iluminación directa, rebotes y reflejos. Para un valle con construcciones cambiantes y una GPU integrada elegimos una aproximación de menor costo.

- **Entorno HDR procedural.** [optics.js](optics.js) genera una panorámica equirectangular de 512 × 256 en coma flotante de 16 bits por componente. Contiene cielo, atmósfera, silueta montañosa y un máximo luminoso. [PMREM](https://threejs.org/docs/pages/PMREMGenerator.html) genera versiones prefiltradas según rugosidad. La sonda es compartida y su intensidad cambia con la hora. No captura la ciudad en tiempo real.
- **Sol y cielo.** Una luz direccional cambia de posición y color en función de la hora. El cielo hemisférico aporta relleno. La noche combina luz azulada con emisión en ventanas y balizas. El disco de la panorámica es fijo, por lo que sus reflejos pueden desalinearse del sol móvil.
- **Sombras.** Una cámara ortográfica observa desde la fuente. Al comparar profundidad se determina la visibilidad. PCF promedia comparaciones vecinas. El mapa sigue el foco de juego y un sesgo reduce el autosombreado. El costo baja al espaciar actualizaciones, aunque las sombras móviles pueden avanzar a saltos.
- **Iluminación precalculada.** En cada inicio se pintan gradientes de luminarias sobre el mapa de la calle. Los puentes evalúan manchas gaussianas. Las superficies cercanas reciben penumbras de contacto mediante un lote de planos instanciados. Estas aproximaciones no propagan energía entre edificios.
- **Oclusión de pantalla.** La profundidad de perspectiva se linealiza con $z=nf/(f-d(f-n))$, con planos 0,3 y 240. Se toman seis pares de muestras opuestas. En un plano inclinado las diferencias tienden a compensarse. En una concavidad hay vecinos más cercanos a ambos lados. Se atenúan discontinuidades grandes y se limita el oscurecimiento al 47 %. Este método local puede marcar bordes y desconoce lo que quedó fuera de cámara.
- **Óptica.** La etapa HDR separa altas luces y aplica dos filtros unidimensionales con pesos 1, 4, 6, 4, 1 divididos por 16. La gaussiana separable requiere diez lecturas por píxel reducido en vez de veinticinco. La composición suma el halo, ajusta el viñeteado y aplica la curva ACES filmic de Three.js. El perfil cinematográfico añade una mezcla de muestras lejanas con profundidad. Es un desenfoque artístico. El monitor recibe una imagen convencional aunque se utilice HDR internamente.

### Luz local para una ciudad que cambia

[probes.js](probes.js) separa geometría, iluminación y consulta. Es posible aislar el efecto comparando **Sin luz local** con **Realista** en la misma escena.

1. **Horizonte en CPU.** Una matriz de 128 × 128 representa alturas de montaña, muestras de copas y volúmenes aproximados de edificios. Desde cada celda se recorren nueve posiciones en cada uno de 16 azimuts. Sea $m$ la mayor pendiente positiva hacia un obstáculo. Su elevación angular es $\alpha=\arctan(m)$. En una superficie horizontal con cielo uniforme, la fracción de irradiancia tapada en ese sector se obtiene integrando $\cos\theta\,\sin\theta$ entre $\pi/2-\alpha$ y $\pi/2$ y dividiendo por la integral del hemisferio. Resulta $\sin^2\alpha=m^2/(1+m^2)$. Una pared a 45° tapa la mitad del aporte de ese sector. El motor aplica el 77 % del promedio para conservar detalle en sombras.
2. **Transferencia local.** Se conservan índices de vecinos y pesos empíricos. Cuando cambia el conjunto de edificios o una obra pasa de tramo de avance (cuartos), se reconstruyen estos enlaces. Cada actualización comprueba hasta doce posiciones hacia el sol. Multiplica la iluminación aproximada de las celdas vecinas por su color según el tipo de superficie y acumula un rebote. De noche se agregan manchas gaussianas cálidas alrededor de luminarias. El intervalo mínimo es 0,42 s, o 1 s en Rendimiento.
3. **Consulta en GPU.** Se suben 64 KiB de RGBA8. RGB contiene el aporte local, alfa la apertura de cielo. En materiales Lambert y Standard, la posición mundial desplazada hacia la normal muestrea la grilla con filtrado bilineal. Se atenúa el cielo difuso y se suma el rebote antes de aplicar la respuesta del material. La influencia se desvanece entre 1,5 y 9 unidades de altura. Una unidad móvil lee el campo al desplazarse sin obligar a reconstruirlo.

Es una aproximación de una sola capa, con colores y factores artísticos. Puede filtrar luz a través de elementos delgados, retardar cambios o causar un pico de CPU al reconstruir la grilla. Los vehículos no son emisores secundarios. El campo no resuelve interiores, rebotes múltiples ni conservación exacta de energía. Las sombras solares, los reflejos especulares y la oclusión de pantalla tienen cálculos independientes.

## 6. Elecciones y costos

| Opción estudiada | Decisión y motivo |
|---|---|
| Blender, glTF y GLB | El [flujo glTF de Blender](https://docs.blender.org/manual/en/latest/addons/import_export/scene_gltf2.html) admite materiales metalicidad-rugosidad. Es una buena ruta para esculturas únicas. En este alcance las secciones paramétricas y los prototipos compartidos permiten regenerar todo sin instalar programas ni descargar modelos. |
| Texturas fotográficas 4K | Una RGBA8 de 4096² ocupa 64 MiB sin mipmaps. Priorizamos mapas repetibles, combinaciones a varias escalas y geometría donde cambia la silueta. El costo es repetición en primeros planos. |
| WebGPU | El [manual de migración de Three.js](https://threejs.org/manual/pages/webgpurenderer) describe la necesidad de reescribir los shaders personalizados para materiales de nodos. WebGL 2 mantuvo el HTML de doble clic y permitió reutilizar e inspeccionar los shaders GLSL. No se hizo una comparación de velocidad entre APIs. |
| Iluminación global dinámica y reflejo plano completo | Exigirían más trabajo de actualización, memoria o vistas de la escena. Se eligieron entorno prefiltrado, relleno, sombras, luz urbana precalculada y oclusión local. No hay trazado de rayos ni iluminación global multirrebote. |
| Geometría por cada detalle | Se agruparon partes rígidas y se conservaron separados rotores y ejes. El suelo, rocas y vegetación usan tres mallas principales y el río y los viaductos otras tres. Véase [optimización de mallas en Three.js](https://threejs.org/manual/pages/optimize-lots-of-objects.html). |

La cantidad de píxeles crece con el cuadrado de la escala. Cada perfil limita tanto el factor de densidad como el presupuesto de píxeles. La interfaz HTML conserva la resolución de pantalla.

| Perfil | Píxeles máximos aproximados | Sombras | Intervalo nominal | Tratamiento |
|---|---:|---:|---:|---|
| Rendimiento | 950 000 | 1024² | 240 ms | Render directo, sin segunda etapa |
| Realista | 1 850 000 | 2048² | 95 ms | HDR, oclusión, halo a 1/6 por eje, 2 muestras MSAA solicitadas |
| Cinematográfico | 3 600 000 | 3072² | 40 ms | HDR, halo a 1/4, desenfoque lejano, 4 muestras MSAA solicitadas |

La capacidad real de multimuestreo depende del controlador. Sin EXT_color_buffer_float se omite la etapa HDR y la sonda, y se dibuja directamente. Ese camino alternativo no se ensayó en un dispositivo sin la extensión.

## 7. Experimentos para el aula

**Pregunta.** ¿Qué mejora la percepción de profundidad sin cambiar la simulación?

1. Compará las variantes A y B en el visor. Elegí tres regiones fijas, por ejemplo el vidrio, la base del edificio y una montaña. Registrá contraste, detalle perceptible y posibles errores. Mantené el encuadre y la hora.
2. Calculá el producto escalar de una normal vertical con rayos a 0°, 30°, 60° y 80° respecto de ella. Dibujá el gráfico. Explicá por qué el brillo de una ventana no sigue únicamente esa curva.
3. Calculá la transmisión de cada canal del agua para d = 0, 0,5 y 1. ¿Cómo cambiaría el color si los tres coeficientes fueran iguales?
4. Consultá los tiempos de [las pruebas](PRUEBAS.md). Compará mediana y percentil 95. Discutí por qué dos perfiles pueden presentar casi la misma cadencia cuando uno tarda más en dibujar.
5. En una copia de trabajo, modificá únicamente el factor de rugosidad de la fachada. Volvé a generar el juego y repetí una captura. Contrastá tu predicción con lo observado.

**Criterio de evaluación.** Una buena conclusión identifica la variable modificada, controla las demás, aporta una medición o dos imágenes equivalentes y explicita qué parte del fenómeno físico queda fuera del modelo.
