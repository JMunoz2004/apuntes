# Errores frecuentes y cómo arreglarlos

Las mismas explicaciones que da la pestaña «¿Te ha dado un error?» de la página de apuntes. Busca (Ctrl+F) una palabra del error que te sale.

## Estás usando código de Colab en Jupyter

**Qué pasa:** El código intenta usar `google.colab`, que solo existe en Google Colab.

**Cómo se arregla:** En la página, cambia «Entorno» a **Jupyter**, vuelve a generar el código y pega de nuevo el bloque 1.

## Falta instalar la librería «X»

**Qué pasa:** Python no encuentra la librería `X` en el entorno del notebook.

**Cómo se arregla:** Ejecuta en una celda `%pip install X` (para sklearn el paquete es `scikit-learn`), luego **Kernel → Restart** y vuelve a ejecutar las celdas desde el principio.

## Falta nbformat para mostrar los gráficos de Plotly

**Qué pasa:** Plotly necesita la librería `nbformat` para dibujar dentro del notebook.

**Cómo se arregla:** Ejecuta `%pip install nbformat`, después **Kernel → Restart** y vuelve a ejecutar todo.

## Tu versión de Dash es antigua

**Qué pasa:** `jupyter_mode` existe desde Dash 2.11 y tu versión es anterior.

**Cómo se arregla:** Ejecuta `%pip install -U dash`, después **Kernel → Restart** y vuelve a ejecutar todo.

## Dash está mal instalado (mezcla de versiones)

**Qué pasa:** En tu Anaconda conviven trozos de dos versiones de Dash: una vieja que busca React 16 y una nueva que ya no trae ese archivo. Reiniciar no basta porque la mezcla está en el disco, no en memoria.

**Cómo se arregla:** En una celda nueva ejecuta:  
`%pip uninstall -y dash dash-renderer dash-core-components dash-html-components dash-table`  
`%pip install dash==2.18.2`  
Después **Kernel → Restart Kernel** y ejecuta los bloques 1, 2 y 3. Si aun así no se ve, cambia la última línea a `app.run(jupyter_mode="external", port=8050)` y abre http://127.0.0.1:8050 en el navegador.

## El puerto 8050 ya está ocupado

**Qué pasa:** Ya hay un dashboard funcionando, de una ejecución anterior o de otro notebook.

**Cómo se arregla:** Reinicia el kernel (**Kernel → Restart**) y ejecuta de nuevo. O cambia la última línea a `app.run(jupyter_mode="inline", jupyter_height=1100, port=8051)`.

## Aviso de joblib en Windows 11 (no es grave)

**Qué pasa:** joblib intenta usar el comando `wmic` para contar los núcleos y Windows 11 ya no lo trae. Es solo un aviso: los resultados se calculan igual.

**Cómo se arregla:** Pon al principio del primer bloque: `import os` y `os.environ["LOKY_MAX_CPU_COUNT"] = str(os.cpu_count())`. Reinicia el kernel. (El código nuevo de la página ya lo trae.)

## Los gráficos de Plotly salen en blanco

**Qué pasa:** Tu JupyterLab no tiene el componente que dibuja los gráficos de Plotly (pasa con Plotly 5.9 de Anaconda 2024 en JupyterLab 4).

**Cómo se arregla:** 1) Ejecuta `%pip install -U plotly nbformat` y haz **Kernel → Restart Kernel**, luego recarga la pestaña del navegador (F5). 2) Si siguen en blanco, añade al principio del bloque 1: `import plotly.io as pio` y `pio.renderers.default = "iframe"` (funciona sin internet).

## No encuentra el CSV

**Qué pasa:** El fichero X no está en la carpeta del notebook.

**Cómo se arregla:** Mueve el CSV a esta carpeta: `X` (o guarda el notebook en la misma carpeta que el CSV) y vuelve a ejecutar.

## No encuentra un fichero

**Qué pasa:** El nombre o la ruta del fichero no coinciden con lo que hay en tu carpeta.

**Cómo se arregla:** Comprueba que el CSV está en la misma carpeta que el notebook y que el nombre es exactamente el mismo (mayúsculas, espacios, «(1)» que añade el navegador al descargar).

## Problema de codificación del CSV (tildes, ñ)

**Qué pasa:** El CSV no está en UTF-8 (típico de ficheros guardados con Excel en Windows).

**Cómo se arregla:** Añade `encoding="latin-1"` a `pd.read_csv(...)`. El código de la página ya lo intenta automáticamente: comprueba que has pegado el bloque 1 completo.

## No puede leer el CSV (separador)

**Qué pasa:** El separador del CSV no es el que espera pandas (por ejemplo `;` en vez de `,`) o hay filas con columnas de más.

**Cómo se arregla:** Prueba `pd.read_csv(fichero, sep=";")`. Si sigue fallando, añade `on_bad_lines="skip"`.

## El CSV está vacío

**Qué pasa:** El fichero que lee no tiene datos.

**Cómo se arregla:** Comprueba que has copiado el CSV correcto y que no está vacío.

## La variable «X» no existe todavía

**Qué pasa:** Estás ejecutando una celda que usa `X`, pero esa variable se crea en una celda anterior que no se ha ejecutado (o se reinició el kernel).

**Cómo se arregla:** Ejecuta las celdas **en orden desde el principio**: **Kernel → Restart & Run All** (o *Run → Run All Cells*). Si `X` es `display`, estás fuera de Jupyter: usa `print` en su lugar.

## No existe la columna o clave «X»

**Qué pasa:** El código busca `X` y no está en el DataFrame (nombre mal escrito, mayúsculas, espacios, o la columna se creó en una celda que no has ejecutado).

**Cómo se arregla:** Mira los nombres reales con `print(df.columns.tolist())`. Si `X` lo crea el bloque 1 (por ejemplo `anio`, `mes` o `*_num`), ejecuta el bloque 1 otra vez.

## Se busca la clase X y no existe

**Qué pasa:** En clasificación, el código espera que el objetivo sea 0/1 y no lo es.

**Cómo se arregla:** En la página, revisa «Clase positiva» y vuelve a generar el código; el bloque 1 crea la columna 0/1.

## «X» no tiene «X»

**Qué pasa:** Se está usando `.X` sobre un objeto de tipo `X` que no lo tiene. Suele pasar por una versión distinta de la librería o por una variable que se ha sobrescrito.

**Cómo se arregla:** Reinicia el kernel y ejecuta todo en orden. Si persiste, copia aquí la línea exacta del error.

## Hay texto donde se esperaban números («X»)

**Qué pasa:** Una columna que debería ser numérica tiene valores de texto (por ejemplo `X`).

**Cómo se arregla:** Convierte la columna: `df["columna"] = pd.to_numeric(df["columna"], errors="coerce")`. Si es una variable categórica, quítala de `features_num` y ponla en `features_cat`.

## Hay valores vacíos (NaN) en los datos del modelo

**Qué pasa:** Los modelos de scikit-learn no aceptan valores vacíos.

**Cómo se arregla:** Antes del modelo usa `datos_modelo = datos_modelo.dropna()` (el código de la página ya lo hace: comprueba que no has cambiado las listas de variables) o rellena con `fillna(df[col].median())`.

## Operación entre texto y números

**Qué pasa:** Se intenta sumar, restar o concatenar texto con números.

**Cómo se arregla:** Convierte a número con `pd.to_numeric(...)` o a texto con `.astype(str)`, según lo que quieras hacer.

## Clasificación con un objetivo continuo

**Qué pasa:** Has usado un modelo de clasificación con una variable numérica continua.

**Cómo se arregla:** En la página, cambia «Tipo de problema» a **Regresión**, o elige una variable objetivo con pocas clases.

## Una clase tiene muy pocos casos

**Qué pasa:** Para estratificar el train/test cada clase necesita al menos 2 registros.

**Cómo se arregla:** Quita `stratify=...` del `train_test_split` o elige otra clase positiva.

## Solo hay una clase en el objetivo

**Qué pasa:** Todos los registros tienen el mismo valor de la variable objetivo, así que no hay nada que clasificar.

**Cómo se arregla:** En la página, revisa la «Clase positiva» (debe ser uno de los valores reales) y vuelve a generar.

## X e y tienen distinto número de filas

**Qué pasa:** Se han quitado filas de X (por ejemplo con dropna) pero no de y, o al revés.

**Cómo se arregla:** Crea X e y a partir del mismo DataFrame ya limpio (`datos_modelo`), como hace el código de la página.

## El modelo espera una tabla y recibe una sola columna

**Qué pasa:** Se ha pasado `df["col"]` (1 dimensión) donde hace falta `df[["col"]]` (2 dimensiones).

**Cómo se arregla:** Usa dobles corchetes: `X = df[["col"]]`.

## Tamaños que no encajan

**Qué pasa:** Se combinan dos arrays de distinto tamaño.

**Cómo se arregla:** Comprueba que usas el mismo conjunto (train con train, test con test).

## Aviso: el modelo no terminó de converger (no es grave)

**Qué pasa:** La regresión logística o la SVM necesitan más iteraciones.

**Cómo se arregla:** Sube `max_iter` (por ejemplo `max_iter=5000`) y asegúrate de usar las variables escaladas (`X_train_sc`).

## Tramos repetidos al cortar una variable

**Qué pasa:** `pd.qcut` no puede hacer los tramos porque hay muchos valores repetidos.

**Cómo se arregla:** Añade `duplicates="drop"` a `pd.qcut(...)` o usa `.rank(method="first")` como en el código de la página.

## Aviso de pandas (no es grave)

**Qué pasa:** Se modifica una copia de un DataFrame filtrado.

**Cómo se arregla:** Añade `.copy()` al filtrar: `aux = df[df["x"] > 0].copy()`. Los resultados no cambian.

## Aviso de versión (no es grave)

**Qué pasa:** Una función va a cambiar en una versión futura de la librería. Ahora funciona igual.

**Cómo se arregla:** Puedes ignorarlo. El código de la página ya silencia los avisos con `warnings.filterwarnings("ignore")`.

## Falta memoria

**Qué pasa:** El ordenador se ha quedado sin memoria (muchos datos o un modelo muy grande).

**Cómo se arregla:** Reduce el Random Forest a `n_estimators=100` o usa una muestra: `df = df.sample(50000, random_state=123)` justo después de cargar los datos.

## Valor no válido en un gráfico (propiedad «X»)

**Qué pasa:** Se le pasa a Plotly un tipo de dato que no acepta en `X` (por ejemplo un Index raro o fechas como texto).

**Cómo se arregla:** Convierte los datos con `.tolist()` o `.astype(str)` antes de pasarlos al gráfico.

## Dos componentes del dashboard tienen el mismo id

**Qué pasa:** En el layout hay dos elementos con el mismo `id`.

**Cómo se arregla:** Cambia uno de los `id` y el `Output`/`Input` que lo usa.

## Un callback usa un id que no está en el layout

**Qué pasa:** Un `Input`/`Output` hace referencia a un componente que no existe en `app.layout`.

**Cómo se arregla:** Comprueba que el id del callback es exactamente igual que el del layout.

## Error dentro de un callback del dashboard

**Qué pasa:** El dashboard se ha dibujado, pero una de las funciones de callback ha fallado al moverse un filtro.

**Cómo se arregla:** Mira el error que sale debajo (en el notebook o en la consola del dashboard) y pégalo aquí. Suele ser un filtro que deja los datos vacíos: comprueba que hay algo seleccionado.

## Error de Dash (X)

**Qué pasa:** Dash ha detectado un problema en el layout o en los callbacks.

**Cómo se arregla:** Revisa que cada `Output` tiene un único callback y que los ids coinciden.

## Error de sangría al pegar

**Qué pasa:** Al pegar el código se ha movido la sangría (los espacios del principio de las líneas).

**Cómo se arregla:** Borra la celda y pega el bloque entero de nuevo con el botón «Copiar» de la página, sin modificar los espacios.

## Error de sintaxis

**Qué pasa:** Hay algo mal escrito: un paréntesis sin cerrar, comillas tipográficas (“ ”) o un trozo de código pegado a medias.

**Cómo se arregla:** Pega otra vez el bloque completo con el botón «Copiar». Si lo has editado, revisa la línea que marca el error.

## Se pide un elemento que no existe

**Qué pasa:** Se accede a una posición de una lista vacía o más corta de lo esperado (por ejemplo, no hay variables numéricas suficientes).

**Cómo se arregla:** Comprueba qué lista está vacía con `print(...)`. Si es `top_vars` o `num_cols`, el dataset tiene muy pocas columnas numéricas.

## Valor no válido

**Qué pasa:** Una función ha recibido un dato que no esperaba: X

**Cómo se arregla:** Fíjate en la línea marcada con `---->` en el error: indica qué función falla. Revisa que los datos de esa línea tienen el tipo y el tamaño correctos.

## Tipo de dato incorrecto

**Qué pasa:** Se ha usado un tipo de dato equivocado: X

**Cómo se arregla:** Fíjate en la línea marcada con `---->`. Suele arreglarse convirtiendo con `.astype(...)` o `pd.to_numeric(...)`.
