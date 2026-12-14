# Comentarios para el informe

Frases para cada parte del informe. Cambia lo que va entre corchetes por tus cifras.

## Introducción y objetivo del análisis

- El objetivo de este informe es entender [problema] a partir de [N] registros de [fuente] entre [fecha inicio] y [fecha fin], y proponer acciones concretas para [objetivo de negocio].
- La dirección de [empresa] necesita saber qué está pasando con [problema], a quién afecta, cuánto cuesta y qué se puede hacer. Este análisis responde a esas cuatro preguntas con datos.
- Se ha analizado la exportación de [sistema] ([N] filas y [M] columnas) siguiendo cuatro pasos: limpieza de datos, análisis exploratorio, modelo predictivo y dashboard de seguimiento.
- El análisis parte de una pregunta principal —[pregunta]— y de varias hipótesis que plantea la dirección, que se comprueban una a una con datos.

## Preguntas de negocio

- ¿Cuánto [problema] hay, cuál es la tasa y está empeorando con el tiempo?
- ¿A quién afecta más (por [grupo 1], [grupo 2] y [grupo 3])?
- ¿Qué factores explican [objetivo] y cuánto pesa cada uno?
- ¿Cuánto dinero supone [problema] al mes y al año?
- ¿Se sostienen con datos las hipótesis de la dirección ([hipótesis 1], [hipótesis 2])?
- ¿Se puede anticipar qué [registros] acabarán en [objetivo] y cómo usarlo cada semana?
- ¿Qué acciones hay que priorizar y qué impacto tendría cada una?
- ¿Cómo ha evolucionado la demanda mes a mes y en qué horas y días se concentra?
- ¿Qué [entidades] generan más ingresos y cuáles están infrautilizadas?

## Orden de las visualizaciones

- El orden seguido va de lo general a lo concreto: primero la calidad del dato, después la distribución de [objetivo], su relación con el resto de variables, su evolución en el tiempo y, por último, la segmentación.
- Se empieza por la distribución del objetivo porque fija la referencia (la tasa media del [x] %) con la que se comparan todos los grupos después.
- Después de ver el «cuánto», los gráficos por grupo responden al «a quién»; la serie temporal responde al «desde cuándo» y el modelo al «por qué».
- Se eligen barras horizontales para comparar grupos (se leen mejor con nombres largos), líneas para la evolución temporal, cajas para comparar distribuciones y mapas de calor para cruzar dos variables.
- Cada gráfico se acompaña de una conclusión con una cifra, para que el comité pueda leer el informe sin interpretar los gráficos por su cuenta.

## Calidad del dato

- Se eliminan [n] duplicados y [n] filas con valores imposibles ([detalle]); quedan [N] registros ([x] % del total original).
- [Columna] tiene un [x] % de nulos porque solo se rellena cuando [condición]: no es un error, pero no se usa en el modelo.
- Los nulos de [columna] ([x] %) se rellenan con la mediana, que no se ve afectada por los valores extremos.
- Los nulos de las variables categóricas se rellenan con «Desconocido» para no perder esos registros y poder ver si se comportan distinto.
- Se unifican [n] variantes de texto de [columna] (mayúsculas, espacios y tildes) en [m] valores; sin esto, un mismo [centro] aparecía como varios distintos.
- Los valores extremos de [columna] (por encima del percentil 99, [p99]) se recortan a ese valor para que no distorsionen las medias, sin eliminar los registros.
- Se eliminan [n] registros con [columna] negativa, que es imposible ([explicación]).
- Se eliminan [n] registros con fecha posterior a la fecha de extracción ([fecha]): son errores de grabación.
- [Columna] se deja fuera del modelo porque se conoce después del resultado (fuga de información): incluirla daría un modelo perfecto en el papel pero inútil en la práctica.
- Las variables con más de un 30 % de nulos se dejan fuera del modelo, porque imputarlas inventaría demasiada información.
- Tras la limpieza los datos son fiables para el análisis: ninguna decisión elimina más del [x] % de los registros.

## Distribución del objetivo

- El [x] % de los registros acaba en [objetivo]: es la referencia con la que se comparan todos los grupos.
- Las clases están desequilibradas ([x] % frente a [y] %), por lo que no basta con la accuracy para valorar el modelo.
- [Objetivo] tiene una media de [x] y una mediana de [y]: la media es mayor porque unos pocos casos muy altos tiran de ella.
- La mitad de los registros tiene un [objetivo] entre [q1] y [q3]; por encima de [p90] solo está el 10 % de los casos.

## Comparar grupos (centros, segmentos, canales…)

- La tasa de [objetivo] cambia mucho según [grupo]: [A] llega al [x] %, frente al [y] % de [B] ([x−y] puntos más).
- [A] tiene [x] veces más [objetivo] que [B], así que el problema no es general sino que se concentra en unos pocos grupos.
- Las diferencias entre [grupos] son pequeñas (entre el [x] % y el [y] %), así que [grupo] no explica por sí solo [objetivo].
- [A] reúne el [x] % de todos los casos aunque solo es el [y] % de los registros: está claramente sobrerrepresentado.
- Tres grupos ([A], [B] y [C]) concentran el [x] % del problema: actuar solo sobre ellos tendría la mayor parte del efecto.
- El orden se mantiene todos los años ([A] siempre es el más alto), así que no es algo puntual sino estructural.
- Por tamaño (burbujas), [A] es el grupo más grande y además el de [objetivo] más alto: es donde más impacto tiene actuar.
- [A] destaca en volumen pero no en tasa: tiene muchos casos porque es grande, no porque sea peor que el resto.

## Cruces de dos variables (mapas de calor)

- Al cruzar [variable 1] y [variable 2], el problema se concentra en [A] con [B] ([x] %), mientras que [C] con [D] apenas llega al [y] %.
- El efecto de [variable 1] depende de [variable 2]: en [A] la diferencia es de [x] puntos y en [B] casi desaparece.
- La celda más alta del mapa de calor ([A] / [B], [x] %) duplica la media: es el perfil de mayor riesgo.
- El mapa de calor muestra que [variable 1] influye igual en todos los [grupos]: las filas tienen la misma forma.

## Comparar en el tiempo y estacionalidad

- Entre [inicio] y [fin], [métrica] pasa de [x] a [y] ([+z] %).
- En el último año [métrica] crece un [x] % respecto al anterior, frente al [y] % del año previo: el problema se acelera.
- Hay estacionalidad: los picos se repiten en [meses] y los mínimos en [meses], todos los años.
- El máximo se alcanza en [mes/año] ([x]) y el mínimo en [mes/año] ([y]).
- Las altas se mantienen en torno a [x] al mes, pero las bajas suben de [y] a [z]: el saldo neto se reduce.
- La demanda se concentra los [días] entre las [h1] y las [h2] h; de madrugada apenas hay uso.
- El cambio de tendencia coincide con [evento, p. ej. la subida de precio de [fecha]]: a partir de ahí [métrica] sube de [x] a [y].
- La última parte del periodo está incompleta (los datos acaban el [fecha]), por eso la curva cae al final: no es una bajada real.
- En los meses de [x] la variación es mayor que el resto del año: conviene planificar la capacidad para esos picos.

## Variables numéricas y correlaciones

- Los casos con [objetivo] tienen una mediana de [variable] de [x], frente a [y] en el resto.
- A más [variable], más [objetivo]: el 25 % con valores más altos tiene un [x] %, frente al [y] % del 25 % más bajo.
- A más [variable], menos [objetivo]: es un factor protector.
- La correlación entre [A] y [B] es [fuerte / moderada / débil] (r = [x]).
- [A] y [B] están muy relacionadas (r = [x]): miden casi lo mismo, así que en el modelo lineal sus coeficientes se reparten el efecto.
- Ninguna variable numérica tiene una correlación fuerte con [objetivo] (máximo r = [x]): el efecto viene de la combinación de varias, por eso hace falta un modelo.
- La distribución de [variable] es asimétrica: la media ([x]) supera a la mediana ([y]) por unos pocos valores muy altos.
- La caja de [A] está claramente por encima de la de [B]: la mitad central de [A] está entre [x] y [y].
- Las cajas de ambos grupos se solapan casi por completo: [variable] no distingue bien entre ellos.

## Segmentos (clustering)

- Con el método del codo y el silhouette se eligen [k] segmentos: más grupos apenas mejoran la separación.
- El segmento [n] ([x] % de los registros) se caracteriza por [variable] alto y [variable] bajo, y tiene la tasa de [objetivo] más alta ([y] %): es el de mayor riesgo.
- El segmento [n] es el más rentable ([variable] medio de [x]) y además el de menor riesgo: hay que cuidarlo.
- El segmento [n] es pequeño ([x] %) pero muy distinto del resto: merece una acción específica.
- Los segmentos permiten pasar de una acción igual para todos a acciones distintas según el perfil.
- En el PCA los grupos se separan bien (las dos primeras componentes explican el [x] % de la varianza), así que la segmentación es consistente.

## Modelo: elección y validación

- Se comparan [modelo 1] y [modelo 2] con los mismos datos: 70 % para entrenar y 30 % para comprobar (test), con la misma semilla para que sea reproducible.
- [Modelo 1] obtiene un AUC de [x] frente a [y] de [modelo 2], así que es el elegido.
- Se elige [modelo] aunque [otro] tenga una métrica parecida, porque es más fácil de explicar al comité (los coeficientes dicen qué sube y qué baja el riesgo).
- Random Forest acierta el 100 % en train pero el [x] % en test: sobreajusta. La regresión logística tiene casi lo mismo en train y test, así que generaliza mejor.
- La diferencia entre train y test es pequeña ([x]), así que el modelo no está memorizando los datos.
- Las variables numéricas se estandarizan con los datos de train para que los coeficientes sean comparables entre sí y no haya fuga del test.
- Las variables categóricas se convierten en variables 0/1 (una por categoría, quitando una de referencia).

## Modelo: métricas de clasificación

- Con una clase minoritaria del [x] %, la accuracy engaña (decir siempre «no» acertaría el [100−x] %); por eso se comparan recall, precisión, F1 y AUC, y se usa class_weight='balanced'.
- El modelo detecta el [x] % de los casos reales (recall) y acierta el [y] % de las veces que avisa (precisión).
- El AUC de [x] indica que, si se coge al azar un caso positivo y uno negativo, el modelo da más riesgo al positivo el [x·100] % de las veces.
- En la matriz de confusión hay [n] falsos negativos (casos que se escapan) y [n] falsos positivos (avisos de más); para el negocio es peor [el primero / el segundo] porque [motivo].
- Si se prefiere no dejar escapar casos, se puede bajar el umbral de 0,5: sube el recall a cambio de más falsos avisos.
- El 10 % de casos con más riesgo según el modelo reúne el [x] % de los casos reales: es [x/10] veces mejor que elegir al azar.

## Modelo: métricas de regresión

- El R² en test es [x]: el modelo explica el [x·100] % de la variación de [objetivo].
- El error medio (MAE) es de [x] [unidades]: en promedio la predicción se desvía esa cantidad del valor real.
- El RMSE ([x]) es mayor que el MAE ([y]) porque penaliza más los errores grandes: hay algunos casos difíciles de predecir.
- En el gráfico de reales frente a predichos los puntos se agrupan cerca de la diagonal, salvo en los valores más altos, donde el modelo se queda corto.

## Modelo: interpretación

- Lo que más aumenta [objetivo] es [A] y lo que más lo reduce es [B] (coeficientes con variables estandarizadas, comparables entre sí).
- Manteniendo lo demás igual, [variable] alto se asocia a más [objetivo]; [variable] alto, a menos.
- En el Random Forest las variables más importantes son [A], [B] y [C]; coinciden con las del modelo lineal, lo que da solidez a la conclusión.
- La importancia dice cuánto usa el modelo cada variable, no si sube o baja el riesgo; para el sentido del efecto hay que mirar los coeficientes.
- La primera división del árbol usa [variable]: si [variable] <= [x], la tasa es del [y] %; si es mayor, del [z] %.
- Las variables de comportamiento ([visitas, uso de la app…]) pesan más que las demográficas ([edad, género]): importa más lo que hace el cliente que quién es.

## Modelo: fuga, limitaciones y uso

- Se dejan fuera [variables] porque se conocen después del resultado: con ellas el modelo acertaba casi el 100 %, pero no serviría para anticipar nada.
- Un AUC tan alto ([x]) hace sospechar de fuga de información; tras quitar [variables] baja a [y], un valor realista.
- Limitaciones: el modelo muestra asociaciones, no causas, y solo usa las variables disponibles en el fichero; [variable importante] no está recogida.
- El modelo se ha entrenado con datos de [periodo]; si cambian las condiciones (precios, competencia), habrá que reentrenarlo.
- Uso en el día a día: cada semana se puntúan los [registros] activos y se contacta primero a los de mayor probabilidad.
- El modelo se expone como una API (/predict) que recibe los datos de un registro y devuelve la probabilidad, para integrarlo en el CRM.

## Hipótesis del enunciado

- La hipótesis de que [X] influye se confirma: [x] % frente al [y] % del resto.
- La hipótesis de [X] no se sostiene: la diferencia es de solo [z] puntos ([x] % frente a [y] %).
- Al contrario de lo que se pensaba, [X] tiene una tasa más baja que el resto ([x] % frente a [y] %).
- [X] influye solo combinado con [Y]: por separado la diferencia es pequeña, pero juntos llegan al [x] %.
- La sospecha sobre [X] se confirma solo en parte: es cierta en [A] ([x] %) pero no en [B] ([y] %).
- Lo que dice [director/área] («[cita]») no se sostiene: su [centro] tiene una tasa del [x] %, por encima de la media ([y] %).
- Los motivos declarados apuntan a [motivo] ([x] %), pero solo se recogieron en el [y] % de los casos, así que hay que tomarlos con cautela.

## Impacto económico

- [Objetivo] supone [x] € al mes (unos [12x] € al año).
- Solo en los últimos 12 meses, [objetivo] ha costado [x] €.
- Reducir [objetivo] un punto equivale a unos [x] € al año.
- Si se consiguiera bajar la tasa de [x] % a [y] % en [grupo], se recuperarían unos [z] € al año.
- La medida propuesta generaría [x] € adicionales, sobre todo en [A] ([y] €).
- Las 10 [entidades] que más facturan suman el [x] % del total; las 10 con menos uso apenas llegan a [y] registros.
- El coste de [acción] ([x] €) se recupera si evita [n] casos al mes.

## Dashboard

- El dashboard permite a cada [director] filtrar su [centro], elegir el periodo y la variable, y ver al momento los indicadores clave sin depender del equipo de datos.
- Tiene [n] indicadores (registros, tasa de [objetivo], [métrica]) que se actualizan con los filtros, y [n] gráficos conectados con un mismo callback.
- El gráfico de ranking resalta los [grupos] seleccionados para compararlos con el resto.
- La pestaña del modelo muestra qué variables pesan más, para que el comité entienda en qué se basan las alertas.
- Uso recomendado: revisarlo cada mes en la reunión de seguimiento y comparar con el mes anterior.

## Conclusiones

- Conclusión principal: [problema] es real y va a más (de [x] % a [y] % en [periodo]), y cuesta unos [z] € al año.
- El problema no es general: se concentra en [grupo A] y [grupo B], que reúnen el [x] % de los casos.
- El factor que más explica [objetivo] es [variable]: [efecto con cifra].
- De las hipótesis de la dirección, se confirma [X] y se descarta [Y].
- Lo que diferencia a los que [se van / cancelan / fallan] es [comportamiento], no [característica que se creía].
- [Objetivo] se puede anticipar: el modelo identifica al [x] % de los casos reales con antelación, lo que permite actuar antes de que ocurra.
- La mayor oportunidad de mejora está en [segmento/acción], con un impacto estimado de [x] € al año.
- Los datos del CRM tienen problemas de calidad ([duplicados, textos, nulos]) que conviene corregir en origen para próximos análisis.
- En resumen: [qué pasa], [a quién afecta], [cuánto cuesta] y [qué hacer].
- La situación de [centro/grupo] es mejor que la media ([x] % frente a [y] %): sus prácticas pueden servir de referencia para el resto.
- No hay una única causa: [objetivo] depende de la combinación de [A], [B] y [C], por eso las acciones deben ser varias y coordinadas.
- El crecimiento de [altas/ventas] esconde el problema: como entran muchos [registros] nuevos, la cifra total no baja, pero la tasa de [objetivo] sí empeora.
- Las promociones atraen volumen pero peor calidad: los que llegan con [promoción] tienen una tasa de [objetivo] del [x] %, frente al [y] % del resto.
- El primer mes es clave: los que [usan poco / no se enganchan] en los primeros 30 días tienen el doble de [objetivo].
- El precio no es el problema principal: los que pagan más no tienen más [objetivo] que los que pagan menos.

## Recomendaciones (priorizadas)

- Prioridad 1: [acción] en [grupo], donde [objetivo] es del [x] % (impacto estimado: [€] al año).
- Prioridad 2: [acción] para [segmento], que reúne el [x] % de los casos.
- Prioridad 3: usar el modelo como alerta semanal y contactar a los [n] casos con más riesgo.
- Acción rápida (sin coste): [acción], que se puede poner en marcha esta semana.
- Revisar la política de [precios/depósitos/promociones]: [cambio concreto] en [segmento].
- Programa de bienvenida para los primeros [30] días: [acciones], porque es cuando se decide si el [cliente] se queda.
- Ofrecer [incentivo] a los [registros] con más riesgo antes de que [se vayan], empezando por los de mayor valor.
- Reforzar la capacidad en [horas/días punta] o aplicar precios dinámicos para repartir la demanda.
- Revisar o reubicar las [entidades] infrautilizadas ([A], [B], [C]) y ampliar las que más generan.
- Aplicar [penalización/tarifa] a partir de [umbral]: generaría [x] € y reduciría [problema].
- Potenciar [canal/programa] ([fidelización, venta directa…]), que tiene la tasa de [objetivo] más baja ([x] %).
- Corregir la calidad del dato en origen: [validaciones concretas] en el formulario del [CRM].
- Recoger siempre el motivo de [la baja / la cancelación] para poder medir mejor las causas.
- Fijar un objetivo medible: bajar [métrica] de [x] a [y] en 6 meses y revisarlo cada mes con el dashboard.
- Hacer una prueba piloto en [centro/grupo] durante [x] meses y comparar con el resto antes de extenderlo.
- Reentrenar el modelo cada [trimestre] con los datos nuevos para que no pierda precisión.

## Próximos pasos y limitaciones

- Este análisis muestra asociaciones, no causas: para confirmar el efecto de [acción] habría que hacer una prueba controlada.
- Faltan datos de [competencia, satisfacción, uso real…] que podrían explicar mejor [objetivo]; conviene empezar a recogerlos.
- El periodo analizado ([fechas]) no incluye [evento]; habrá que revisar las conclusiones cuando haya más datos.
- Siguiente paso: integrar el modelo en el [CRM] y medir cuántos casos se evitan con las acciones propuestas.
- Con más histórico se podría predecir también cuándo ocurrirá [objetivo], no solo si ocurrirá.

## Frases de cierre

- Con estas medidas, el objetivo es reducir [objetivo] en [x] puntos en un año, lo que supondría unos [y] € al año.
- El dashboard permitirá a cada [centro] seguir su evolución y comprobar si las acciones funcionan.
- Recomendamos empezar por la prioridad 1, que tiene el mayor impacto y el menor coste.
- Los datos confirman que el problema existe, que está concentrado y que se puede anticipar: hay margen real de mejora.
