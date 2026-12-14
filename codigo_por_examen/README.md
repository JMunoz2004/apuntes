# Código por tipo de examen

Código completo, bloque a bloque, para consultarlo a mano (también en https://jmunoz2004.github.io/apuntes/). Cada notebook se lee directamente en GitHub.

| Notebook | Qué enseña |
|---|---|
| `00_general.ipynb` | **Sirve para cualquier examen**: solo se cambia la celda de configuración (fichero, objetivo, grupo, fecha, columnas a excluir) |
| `01_hotel_cancelaciones.ipynb` | Clasificación, 2 modelos comparados, clustering K-Means, hipótesis del enunciado, fuga de información, API Flask `/predict` |
| `02_hotel_precio_regresion.ipynb` | Regresión (lineal y Random Forest), R² / RMSE, coeficientes e importancias |
| `03_recargas_electricas.ipynb` | Mapa, mapa de calor hora × día, top 10 e infrautilizados, penalización por minuto, clase minoritaria (`class_weight='balanced'`), API con `requests`, dashboard con `DatePickerRange` y KPIs |
| `04_gimnasio_bajas_enunciado_abierto.ipynb` | Enunciado abierto: objetivo implícito (bajas), duplicados, fechas imposibles, textos con tildes, teorías a comprobar, coste de las bajas, uso semanal del modelo |
| `05_seguro_medico.ipynb` | Clasificación con datos médicos |
| `06_vivienda_serie_temporal.ipynb` | Serie temporal por barrio |
| `07_estudiantes_arbol.ipynb` | Modelo concreto pedido: árbol de decisión |
| `08_micromovilidad_elasticnet.ipynb` | ElasticNet con datos agregados por fecha |
| `09_pinguinos_svm.ipynb` | SVM lineal |
| `comentarios_informe.md` | 157 frases para el informe en 22 apartados: introducción, preguntas, calidad del dato, comparaciones, modelo, hipótesis, impacto económico, dashboard, conclusiones y recomendaciones |
| `errores_frecuentes.md` | Errores típicos de Jupyter, pandas, sklearn y Dash, y cómo arreglarlos |

Orden de los bloques: celda 0 (instalar y reiniciar el kernel) → 1 calidad del dato y gráficos → 2 modelo → 3 dashboard → 4 cifras clave → 5 informe (se abre en el navegador; Ctrl+P → Guardar como PDF).

Para usarlo con otros datos, cambia en el bloque 1 el nombre del CSV y en los bloques el nombre de las columnas.
