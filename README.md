# Apuntes DAVD

Página: https://jmunoz2004.github.io/apuntes/ (genera el código a partir del enunciado y el CSV) · Código por tipo de examen: https://jmunoz2004.github.io/apuntes/codigo.html

Plantillas simples para el examen final de *Desarrollo de Aplicaciones para la Visualización de Datos*.

| Archivo | Para qué sirve |
|---|---|
| `01_plantilla_analisis.ipynb` | Limpieza, EDA (8 gráficos), clustering K-Means y modelo (clasificación o regresión) con coeficientes |
| `app.py` | Dashboard Dash: 3 filtros, 3 KPIs, 4 gráficos y 1 callback con varias salidas |
| `api.py` + `test_api.py` | API REST con Flask (`POST /predict`) |
| `requirements.txt` + `Procfile` | Despliegue en Render |
| `datos.csv` | Datos de ejemplo (vuelos) para probar todo |
| `codigo_por_examen/` | Código completo por tipo de examen (hotel, recargas eléctricas, gimnasio, seguro médico, vivienda…) y guía de errores frecuentes |

## Cómo usarlo

1. Cambia la celda **CONFIGURACIÓN** del notebook (CSV, target, columnas a excluir) y ejecútalo entero.
   Genera `datos_limpios.csv` y `coeficientes.csv`.
2. Cambia el bloque **CONFIGURACIÓN** de `app.py` y ejecuta `python app.py` → http://127.0.0.1:8050
3. (Opcional) Guarda el modelo con `joblib` (ver `api.py`), ejecuta `python api.py` y prueba con `python test_api.py`.

## Entorno

```bash
conda create -n davd python=3.11 -y
conda activate davd
pip install -r requirements.txt jupyter
```

## Despliegue en Render

1. Sube el repo a GitHub (con `datos_limpios.csv` y `coeficientes.csv`).
2. Render → New → Web Service → conecta el repo.
3. Build command: `pip install -r requirements.txt` · Start command: `gunicorn app:server`

## Chuleta rápida

```python
df.isna().mean()*100                        # % nulos
df.duplicated().sum()                       # duplicados
df["col"].str.strip().str.title()           # limpiar texto
pd.to_datetime(df["fecha"])                 # fechas
df.groupby("a")["b"].mean()                 # agregar
df.pivot_table(index="a", columns="b", values="c", aggfunc="mean")
pd.get_dummies(X, drop_first=True)          # categóricas -> dummies
```

Recordatorios del examen: comentar entradas/salidas de las funciones, explicar cada gráfico, **no usar variables con data leakage** en el modelo, y en clases desequilibradas mirar recall/F1/AUC, no solo accuracy.
