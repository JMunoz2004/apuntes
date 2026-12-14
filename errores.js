/* Explicador de errores — base de errores típicos, sin IA */
(function (root) {
  "use strict";

  // Cada regla: patrón que se busca en el error, qué significa y cómo arreglarlo.
  // {1}, {2}... se sustituyen por los grupos capturados del patrón.
  const REGLAS = [
    // ---------- Instalación / entorno ----------
    { re: /No module named ['"]google['"]|google\.colab/i, titulo: "Estás usando código de Colab en Jupyter",
      que: "El código intenta usar `google.colab`, que solo existe en Google Colab.",
      arreglo: "En la página, cambia «Entorno» a **Jupyter**, vuelve a generar el código y pega de nuevo el bloque 1." },
    { re: /No module named ['"]([\w.]+)['"]/i, titulo: "Falta instalar la librería «{1}»",
      que: "Python no encuentra la librería `{1}` en el entorno del notebook.",
      arreglo: "Ejecuta en una celda `%pip install {1}` (para sklearn el paquete es `scikit-learn`), luego **Kernel → Restart** y vuelve a ejecutar las celdas desde el principio.",
      fix: (m) => m[1].startsWith("sklearn") ? "%pip install scikit-learn" : "%pip install " + m[1].split(".")[0] },
    { re: /Mime type rendering requires nbformat/i, titulo: "Falta nbformat para mostrar los gráficos de Plotly",
      que: "Plotly necesita la librería `nbformat` para dibujar dentro del notebook.",
      arreglo: "Ejecuta `%pip install nbformat`, después **Kernel → Restart** y vuelve a ejecutar todo." },
    { re: /unexpected keyword argument ['"]jupyter_(mode|height)['"]|run\(\) got an unexpected keyword/i, titulo: "Tu versión de Dash es antigua",
      que: "`jupyter_mode` existe desde Dash 2.11 y tu versión es anterior.",
      arreglo: "Ejecuta `%pip install -U dash`, después **Kernel → Restart** y vuelve a ejecutar todo." },
    { re: /deps[\\/]+react@|react@[\d.]+\.js|dash[\\/]+deps|dash_renderer|_dash-component-suites/i, titulo: "Dash está mal instalado (mezcla de versiones)",
      que: "En tu Anaconda conviven trozos de dos versiones de Dash: una vieja que busca React 16 y una nueva que ya no trae ese archivo. Reiniciar no basta porque la mezcla está en el disco, no en memoria.",
      arreglo: "En una celda nueva ejecuta:\n`%pip uninstall -y dash dash-renderer dash-core-components dash-html-components dash-table`\n`%pip install dash==2.18.2`\nDespués **Kernel → Restart Kernel** y ejecuta los bloques 1, 2 y 3. Si aun así no se ve, cambia la última línea a `app.run(jupyter_mode=\"external\", port=8050)` y abre http://127.0.0.1:8050 en el navegador." },
    { re: /Address already in use|port 8050 is in use|\[Errno (98|48|10048)\]/i, titulo: "El puerto 8050 ya está ocupado",
      que: "Ya hay un dashboard funcionando, de una ejecución anterior o de otro notebook.",
      arreglo: "Reinicia el kernel (**Kernel → Restart**) y ejecuta de nuevo. O cambia la última línea a `app.run(jupyter_mode=\"inline\", jupyter_height=1100, port=8051)`." },
    { re: /_count_physical_cores|wmic|Could not find the number of physical cores/i, titulo: "Aviso de joblib en Windows 11 (no es grave)",
      que: "joblib intenta usar el comando `wmic` para contar los núcleos y Windows 11 ya no lo trae. Es solo un aviso: los resultados se calculan igual.",
      arreglo: "Pon al principio del primer bloque: `import os` y `os.environ[\"LOKY_MAX_CPU_COUNT\"] = str(os.cpu_count())`. Reinicia el kernel. (El código nuevo de la página ya lo trae.)" },

    { re: /en blanco|no se ven|no aparecen|no salen|blank|vac[ií]os? los gr[aá]ficos|gr[aá]ficos? (vac[ií]os?|en blanco)/i, titulo: "Los gráficos de Plotly salen en blanco",
      que: "Tu JupyterLab no tiene el componente que dibuja los gráficos de Plotly (pasa con Plotly 5.9 de Anaconda 2024 en JupyterLab 4).",
      arreglo: "1) Ejecuta `%pip install -U plotly nbformat` y haz **Kernel → Restart Kernel**, luego recarga la pestaña del navegador (F5). 2) Si siguen en blanco, añade al principio del bloque 1: `import plotly.io as pio` y `pio.renderers.default = \"iframe\"` (funciona sin internet)." },

    // ---------- Carga de datos ----------
    { re: /No encuentro (.+?)\. Ponlo en la carpeta del notebook: (.+)/i, titulo: "No encuentra el CSV",
      que: "El fichero {1} no está en la carpeta del notebook.",
      arreglo: "Mueve el CSV a esta carpeta: `{2}` (o guarda el notebook en la misma carpeta que el CSV) y vuelve a ejecutar." },
    { re: /FileNotFoundError|No such file or directory/i, titulo: "No encuentra un fichero",
      que: "El nombre o la ruta del fichero no coinciden con lo que hay en tu carpeta.",
      arreglo: "Comprueba que el CSV está en la misma carpeta que el notebook y que el nombre es exactamente el mismo (mayúsculas, espacios, «(1)» que añade el navegador al descargar)." },
    { re: /UnicodeDecodeError/i, titulo: "Problema de codificación del CSV (tildes, ñ)",
      que: "El CSV no está en UTF-8 (típico de ficheros guardados con Excel en Windows).",
      arreglo: "Añade `encoding=\"latin-1\"` a `pd.read_csv(...)`. El código de la página ya lo intenta automáticamente: comprueba que has pegado el bloque 1 completo." },
    { re: /ParserError|Error tokenizing data|Expected \d+ fields/i, titulo: "No puede leer el CSV (separador)",
      que: "El separador del CSV no es el que espera pandas (por ejemplo `;` en vez de `,`) o hay filas con columnas de más.",
      arreglo: "Prueba `pd.read_csv(fichero, sep=\";\")`. Si sigue fallando, añade `on_bad_lines=\"skip\"`." },
    { re: /EmptyDataError|No columns to parse/i, titulo: "El CSV está vacío", que: "El fichero que lee no tiene datos.", arreglo: "Comprueba que has copiado el CSV correcto y que no está vacío." },

    // ---------- Nombres y variables ----------
    { re: /NameError: name ['"](\w+)['"] is not defined/i, titulo: "La variable «{1}» no existe todavía",
      que: "Estás ejecutando una celda que usa `{1}`, pero esa variable se crea en una celda anterior que no se ha ejecutado (o se reinició el kernel).",
      arreglo: "Ejecuta las celdas **en orden desde el principio**: **Kernel → Restart & Run All** (o *Run → Run All Cells*). Si `{1}` es `display`, estás fuera de Jupyter: usa `print` en su lugar." },
    { re: /KeyError: ['"]([^'"]+)['"]/i, titulo: "No existe la columna o clave «{1}»",
      que: "El código busca `{1}` y no está en el DataFrame (nombre mal escrito, mayúsculas, espacios, o la columna se creó en una celda que no has ejecutado).",
      arreglo: "Mira los nombres reales con `print(df.columns.tolist())`. Si `{1}` lo crea el bloque 1 (por ejemplo `anio`, `mes` o `*_num`), ejecuta el bloque 1 otra vez." },
    { re: /KeyError: (\d+)/i, titulo: "Se busca la clase {1} y no existe",
      que: "En clasificación, el código espera que el objetivo sea 0/1 y no lo es.",
      arreglo: "En la página, revisa «Clase positiva» y vuelve a generar el código; el bloque 1 crea la columna 0/1." },
    { re: /AttributeError: ['"]?(\w+)['"]? object has no attribute ['"](\w+)['"]/i, titulo: "«{1}» no tiene «{2}»",
      que: "Se está usando `.{2}` sobre un objeto de tipo `{1}` que no lo tiene. Suele pasar por una versión distinta de la librería o por una variable que se ha sobrescrito.",
      arreglo: "Reinicia el kernel y ejecuta todo en orden. Si persiste, copia aquí la línea exacta del error." },

    // ---------- Tipos de datos ----------
    { re: /could not convert string to float: ['"]?([^'"\n]*)/i, titulo: "Hay texto donde se esperaban números («{1}»)",
      que: "Una columna que debería ser numérica tiene valores de texto (por ejemplo `{1}`).",
      arreglo: "Convierte la columna: `df[\"columna\"] = pd.to_numeric(df[\"columna\"], errors=\"coerce\")`. Si es una variable categórica, quítala de `features_num` y ponla en `features_cat`." },
    { re: /Input (X )?contains NaN|Input contains infinity|contains NaN/i, titulo: "Hay valores vacíos (NaN) en los datos del modelo",
      que: "Los modelos de scikit-learn no aceptan valores vacíos.",
      arreglo: "Antes del modelo usa `datos_modelo = datos_modelo.dropna()` (el código de la página ya lo hace: comprueba que no has cambiado las listas de variables) o rellena con `fillna(df[col].median())`." },
    { re: /unsupported operand type\(s\)|can only concatenate str|must be str, not/i, titulo: "Operación entre texto y números",
      que: "Se intenta sumar, restar o concatenar texto con números.",
      arreglo: "Convierte a número con `pd.to_numeric(...)` o a texto con `.astype(str)`, según lo que quieras hacer." },
    { re: /Unknown label type|continuous/i, titulo: "Clasificación con un objetivo continuo",
      que: "Has usado un modelo de clasificación con una variable numérica continua.",
      arreglo: "En la página, cambia «Tipo de problema» a **Regresión**, o elige una variable objetivo con pocas clases." },
    { re: /least populated class in y has only 1 member|should be greater or equal to 2/i, titulo: "Una clase tiene muy pocos casos",
      que: "Para estratificar el train/test cada clase necesita al menos 2 registros.",
      arreglo: "Quita `stratify=...` del `train_test_split` o elige otra clase positiva." },
    { re: /Only one class (is )?present in y_true|needs samples of at least 2 classes|contains only one class/i, titulo: "Solo hay una clase en el objetivo",
      que: "Todos los registros tienen el mismo valor de la variable objetivo, así que no hay nada que clasificar.",
      arreglo: "En la página, revisa la «Clase positiva» (debe ser uno de los valores reales) y vuelve a generar." },
    { re: /Found input variables with inconsistent numbers of samples/i, titulo: "X e y tienen distinto número de filas",
      que: "Se han quitado filas de X (por ejemplo con dropna) pero no de y, o al revés.",
      arreglo: "Crea X e y a partir del mismo DataFrame ya limpio (`datos_modelo`), como hace el código de la página." },
    { re: /Expected 2D array, got 1D array/i, titulo: "El modelo espera una tabla y recibe una sola columna",
      que: "Se ha pasado `df[\"col\"]` (1 dimensión) donde hace falta `df[[\"col\"]]` (2 dimensiones).",
      arreglo: "Usa dobles corchetes: `X = df[[\"col\"]]`." },
    { re: /could not broadcast|shapes .* not aligned|operands could not be broadcast/i, titulo: "Tamaños que no encajan",
      que: "Se combinan dos arrays de distinto tamaño.",
      arreglo: "Comprueba que usas el mismo conjunto (train con train, test con test)." },
    { re: /ConvergenceWarning|failed to converge|lbfgs failed/i, titulo: "Aviso: el modelo no terminó de converger (no es grave)",
      que: "La regresión logística o la SVM necesitan más iteraciones.",
      arreglo: "Sube `max_iter` (por ejemplo `max_iter=5000`) y asegúrate de usar las variables escaladas (`X_train_sc`)." },
    { re: /Bin edges must be unique|duplicates='drop'/i, titulo: "Tramos repetidos al cortar una variable",
      que: "`pd.qcut` no puede hacer los tramos porque hay muchos valores repetidos.",
      arreglo: "Añade `duplicates=\"drop\"` a `pd.qcut(...)` o usa `.rank(method=\"first\")` como en el código de la página." },
    { re: /SettingWithCopyWarning/i, titulo: "Aviso de pandas (no es grave)",
      que: "Se modifica una copia de un DataFrame filtrado.",
      arreglo: "Añade `.copy()` al filtrar: `aux = df[df[\"x\"] > 0].copy()`. Los resultados no cambian." },
    { re: /FutureWarning|DeprecationWarning/i, titulo: "Aviso de versión (no es grave)",
      que: "Una función va a cambiar en una versión futura de la librería. Ahora funciona igual.",
      arreglo: "Puedes ignorarlo. El código de la página ya silencia los avisos con `warnings.filterwarnings(\"ignore\")`." },
    { re: /MemoryError|Unable to allocate|Kernel (died|Restarting)|The kernel appears to have died/i, titulo: "Falta memoria",
      que: "El ordenador se ha quedado sin memoria (muchos datos o un modelo muy grande).",
      arreglo: "Reduce el Random Forest a `n_estimators=100` o usa una muestra: `df = df.sample(50000, random_state=123)` justo después de cargar los datos." },

    // ---------- Plotly / Dash ----------
    { re: /Invalid value of type .* received for the ['"](\w+)['"] property/i, titulo: "Valor no válido en un gráfico (propiedad «{1}»)",
      que: "Se le pasa a Plotly un tipo de dato que no acepta en `{1}` (por ejemplo un Index raro o fechas como texto).",
      arreglo: "Convierte los datos con `.tolist()` o `.astype(str)` antes de pasarlos al gráfico." },
    { re: /DuplicateIdError|Duplicate component id/i, titulo: "Dos componentes del dashboard tienen el mismo id",
      que: "En el layout hay dos elementos con el mismo `id`.",
      arreglo: "Cambia uno de los `id` y el `Output`/`Input` que lo usa." },
    { re: /nonexistent object was used in an? `?(Input|Output|State)`?|A nonexistent object|ID not found in layout/i, titulo: "Un callback usa un id que no está en el layout",
      que: "Un `Input`/`Output` hace referencia a un componente que no existe en `app.layout`.",
      arreglo: "Comprueba que el id del callback es exactamente igual que el del layout." },
    { re: /Callback error updating|callback.*error/i, titulo: "Error dentro de un callback del dashboard",
      que: "El dashboard se ha dibujado, pero una de las funciones de callback ha fallado al moverse un filtro.",
      arreglo: "Mira el error que sale debajo (en el notebook o en la consola del dashboard) y pégalo aquí. Suele ser un filtro que deja los datos vacíos: comprueba que hay algo seleccionado." },
    { re: /dash\.exceptions\.(\w+)/i, titulo: "Error de Dash ({1})", que: "Dash ha detectado un problema en el layout o en los callbacks.",
      arreglo: "Revisa que cada `Output` tiene un único callback y que los ids coinciden." },

    // ---------- Sintaxis ----------
    { re: /IndentationError|unexpected indent|expected an indented block/i, titulo: "Error de sangría al pegar",
      que: "Al pegar el código se ha movido la sangría (los espacios del principio de las líneas).",
      arreglo: "Borra la celda y pega el bloque entero de nuevo con el botón «Copiar» de la página, sin modificar los espacios." },
    { re: /invalid character|invalid syntax|SyntaxError/i, titulo: "Error de sintaxis",
      que: "Hay algo mal escrito: un paréntesis sin cerrar, comillas tipográficas (“ ”) o un trozo de código pegado a medias.",
      arreglo: "Pega otra vez el bloque completo con el botón «Copiar». Si lo has editado, revisa la línea que marca el error." },
    { generico: true, re: /IndexError: (list|single positional|index) .*out of (range|bounds)/i, titulo: "Se pide un elemento que no existe",
      que: "Se accede a una posición de una lista vacía o más corta de lo esperado (por ejemplo, no hay variables numéricas suficientes).",
      arreglo: "Comprueba qué lista está vacía con `print(...)`. Si es `top_vars` o `num_cols`, el dataset tiene muy pocas columnas numéricas." },
    { generico: true, re: /ValueError: (.+)/i, titulo: "Valor no válido",
      que: "Una función ha recibido un dato que no esperaba: {1}",
      arreglo: "Fíjate en la línea marcada con `---->` en el error: indica qué función falla. Revisa que los datos de esa línea tienen el tipo y el tamaño correctos." },
    { generico: true, re: /TypeError: (.+)/i, titulo: "Tipo de dato incorrecto",
      que: "Se ha usado un tipo de dato equivocado: {1}",
      arreglo: "Fíjate en la línea marcada con `---->`. Suele arreglarse convirtiendo con `.astype(...)` o `pd.to_numeric(...)`." },
  ];

  function fill(s, m) {
    return s.replace(/\{(\d)\}/g, (_, i) => (m[+i] || "").trim());
  }

  function explicar(texto) {
    const t = (texto || "").replace(/\x1b\[[0-9;]*m/g, "");
    const out = [];
    const ultima = t.trim().split(/\n/).filter((l) => /^\w*(Error|Exception|Warning)\b|^\w+Error:|^\w+Warning:/.test(l.trim())).pop();
    const flechas = [...t.matchAll(/^-+>\s*\d*\s*(.+)$/gm)];
    const lineaFlecha = flechas.length ? flechas[0][1] : null;
    const lineaNum = (t.match(/line (\d+)/i) || [])[1];
    for (const r of REGLAS) {
      const flags = r.re.flags.includes("g") ? r.re.flags : r.re.flags + "g";
      const todas = [...t.matchAll(new RegExp(r.re.source, flags))];
      const m = todas.length ? todas[todas.length - 1] : null;
      if (m) {
        if (r.generico && out.length) continue;
        out.push({ titulo: fill(r.titulo, m), que: fill(r.que, m), arreglo: fill(r.arreglo, m) });
        if (out.length >= 2) break;
      }
    }
    return { reconocido: out.length > 0, explicaciones: out, ultima: ultima || null, linea: lineaFlecha || null, numLinea: lineaNum || null };
  }

  const api = { explicar, REGLAS };
  root.DAVD_ERRORES = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})(typeof window !== "undefined" ? window : globalThis);
