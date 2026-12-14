# Comentarios para el informe

Plantillas para comparar grupos, periodos, variables y modelos. Cambia lo que va entre corchetes por tus cifras.

## Comparar grupos (centros, segmentos, canales…)

- La tasa de [objetivo] cambia mucho según [grupo]: [A] llega al [x] %, frente al [y] % de [B] ([x−y] puntos más).
- Las diferencias entre [grupos] son pequeñas (entre el [x] % y el [y] %), así que [grupo] no explica por sí solo [objetivo].
- [A] reúne el [x] % de todos los casos aunque solo es el [y] % de los registros: está claramente sobrerrepresentado.
- Al cruzar [variable 1] y [variable 2], el problema se concentra en [A] con [B] ([x] %), mientras que [C] con [D] apenas llega al [y] %.
- El orden se mantiene todos los años ([A] siempre es el más alto), así que no es algo puntual sino estructural.
- Por tamaño (burbujas), [A] es el grupo más grande y además el de [objetivo] más alto: es donde más impacto tiene actuar.

## Comparar en el tiempo

- Entre [inicio] y [fin], [métrica] pasa de [x] a [y] ([+z] %).
- Hay estacionalidad: los picos se repiten en [meses] y los mínimos en [meses].
- En el último año [métrica] crece un [x] % respecto al anterior, frente al [y] % del año previo: el problema se acelera.
- Las altas se mantienen en torno a [x] al mes, pero las bajas suben de [y] a [z]: el saldo neto se reduce.
- La demanda se concentra los [días] entre las [h1] y las [h2] h; de madrugada apenas hay uso.
- La última parte del periodo está incompleta (los datos acaban el [fecha]), por eso la curva cae al final: no es una bajada real.

## Comparar variables numéricas

- Los casos con [objetivo] tienen una mediana de [variable] de [x], frente a [y] en el resto.
- A más [variable], más [objetivo]: el 25 % con valores más altos tiene un [x] %, frente al [y] % del 25 % más bajo.
- La correlación entre [A] y [B] es [fuerte / moderada / débil] (r = [x]); al estar tan relacionadas, en el modelo lineal sus coeficientes se reparten el efecto.
- La distribución de [variable] es asimétrica: la media ([x]) supera a la mediana ([y]) por unos pocos valores muy altos.
- La caja de [A] está claramente por encima de la de [B]: la mitad central de [A] está entre [x] y [y].

## Comparar modelos

- Se comparan [modelo 1] y [modelo 2] con los mismos datos de test (30 %). [Modelo 1] obtiene un AUC de [x] frente a [y], así que es el elegido.
- Random Forest acierta el 100 % en train pero el [x] % en test: sobreajusta. La regresión logística tiene casi lo mismo en train y test, así que generaliza mejor.
- Con una clase minoritaria del [x] %, la accuracy engaña (decir siempre «no» acertaría el [100−x] %); por eso se comparan recall, precisión, F1 y AUC, y se usa class_weight='balanced'.
- El modelo detecta el [x] % de los casos reales (recall) y acierta el [y] % de las veces que avisa (precisión).
- El R² en test es [x]: el modelo explica el [x·100] % de la variación de [objetivo], con un error medio de [MAE] (MAE).
- Lo que más aumenta [objetivo] es [A] y lo que más lo reduce es [B] (coeficientes con variables estandarizadas, comparables entre sí).
- El 10 % de casos con más riesgo según el modelo reúne el [x] % de los casos reales: es [x/10] veces mejor que elegir al azar.
- Uso en el día a día: cada semana se puntúan los casos activos y se actúa primero sobre los de mayor probabilidad.

## Hipótesis del enunciado

- La hipótesis de que [X] influye se confirma: [x] % frente al [y] % del resto.
- La hipótesis de [X] no se sostiene: la diferencia es de solo [z] puntos ([x] % frente a [y] %).
- Al contrario de lo que se pensaba, [X] tiene una tasa más baja que el resto ([x] % frente a [y] %).
- [X] influye solo combinado con [Y]: por separado la diferencia es pequeña, pero juntos llegan al [x] %.

## Impacto económico

- [Objetivo] supone [x] € al mes (unos [12x] € al año).
- Reducir [objetivo] un punto equivale a unos [x] € al año.
- La medida propuesta generaría [x] € adicionales, sobre todo en [A] ([y] €).
- Las 10 [entidades] que más facturan suman el [x] % del total; las 10 con menos uso apenas llegan a [y] registros.

## Calidad del dato

- Se eliminan [n] duplicados y [n] filas con valores imposibles ([detalle]); quedan [N] registros.
- [Columna] tiene un [x] % de nulos porque solo se rellena cuando [condición]: no es un error, pero no se usa en el modelo.
- Se unifican [n] variantes de texto de [columna] (mayúsculas, espacios y tildes) en [m] valores.
- Los valores extremos de [columna] (por encima del percentil 99, [p99]) se recortan a ese valor para que no distorsionen las medias.
- [Columna] se deja fuera del modelo porque se conoce después del resultado (fuga de información).

## Recomendaciones

- Prioridad 1: [acción] en [grupo], donde [objetivo] es del [x] % (impacto estimado: [€]).
- Prioridad 2: [acción] para [segmento], que reúne el [x] % de los casos.
- Prioridad 3: usar el modelo como alerta semanal y contactar a los [n] casos con más riesgo.
- Seguimiento: revisar el dashboard cada mes con el objetivo de bajar [métrica] de [x] a [y] en 6 meses.
