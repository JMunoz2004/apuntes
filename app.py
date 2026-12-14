# Dashboard plantilla para el examen
# Usa datos_limpios.csv y coeficientes.csv generados por el notebook
import pandas as pd
import plotly.express as px
from dash import Dash, Input, Output, dcc, html

# ---------- CONFIGURACIÓN ----------
TARGET = "is_delayed"
COL_GRUPO = "airline"        # filtro dropdown
COL_CAT2 = "origin"          # filtro checklist
COL_NUM = "distance_km"      # variable numérica para el histograma
COL_FECHA = "flight_date"
# -----------------------------------

df = pd.read_csv("datos_limpios.csv", parse_dates=[COL_FECHA])
coefs = pd.read_csv("coeficientes.csv")

# Opciones de los componentes
opciones_grupo = [{"label": g, "value": g} for g in sorted(df[COL_GRUPO].unique())]
opciones_cat2 = [{"label": c, "value": c} for c in sorted(df[COL_CAT2].unique())]

# Gráfico fijo de coeficientes (no depende de filtros)
fig_coefs = px.bar(coefs.sort_values("coeficiente"), x="coeficiente", y="variable", orientation="h",
                   color="coeficiente", color_continuous_scale="RdBu_r", title="Factores del modelo")


def tarjeta(titulo, id_valor):
    """Entrada: título y id del valor. Salida: Div con estilo de tarjeta KPI."""
    return html.Div([html.H4(titulo), html.H2(id=id_valor)],
                    style={"width": "30%", "display": "inline-block", "textAlign": "center",
                           "backgroundColor": "#f2f2f2", "margin": "1%", "borderRadius": "10px"})


app = Dash(__name__)
server = app.server   # necesario para Render

app.layout = html.Div([
    html.H1("Dashboard de análisis", style={"textAlign": "center", "backgroundColor": "lightblue"}),

    # Filtros
    html.Div([
        html.Div([html.Label("Grupo"),
                  dcc.Dropdown(id="dropdown", options=opciones_grupo, value=[o["value"] for o in opciones_grupo], multi=True)],
                 style={"width": "45%", "display": "inline-block"}),
        html.Div([html.Label("Fechas"),
                  dcc.DatePickerRange(id="fechas", start_date=df[COL_FECHA].min(), end_date=df[COL_FECHA].max())],
                 style={"width": "45%", "display": "inline-block", "marginLeft": "5%"}),
    ]),
    html.Label(COL_CAT2),
    dcc.Checklist(id="checklist", options=opciones_cat2, value=[o["value"] for o in opciones_cat2], inline=True),

    # KPIs
    html.Div([tarjeta("Registros", "kpi1"), tarjeta(f"{TARGET} medio", "kpi2"), tarjeta(f"{COL_NUM} medio", "kpi3")]),

    # Gráficos
    html.Div([dcc.Graph(id="g_linea", style={"width": "50%", "display": "inline-block"}),
              dcc.Graph(id="g_barras", style={"width": "50%", "display": "inline-block"})]),
    html.Div([dcc.Graph(id="g_hist", style={"width": "50%", "display": "inline-block"}),
              dcc.Graph(figure=fig_coefs, style={"width": "50%", "display": "inline-block"})]),
])


@app.callback(
    [Output("kpi1", "children"), Output("kpi2", "children"), Output("kpi3", "children"),
     Output("g_linea", "figure"), Output("g_barras", "figure"), Output("g_hist", "figure")],
    [Input("dropdown", "value"), Input("checklist", "value"),
     Input("fechas", "start_date"), Input("fechas", "end_date")]
)
def actualizar(grupos, cats, inicio, fin):
    """Entradas: valores de los filtros. Salidas: 3 KPIs y 3 figuras filtradas."""
    d = df[df[COL_GRUPO].isin(grupos) & df[COL_CAT2].isin(cats) & df[COL_FECHA].between(inicio, fin)]

    serie = d.groupby(d[COL_FECHA].dt.to_period("M").astype(str))[TARGET].mean().reset_index()
    fig1 = px.line(serie, x=COL_FECHA, y=TARGET, markers=True, title="Evolución mensual")

    barras = d.groupby(COL_GRUPO)[TARGET].mean().reset_index()
    fig2 = px.bar(barras, x=COL_GRUPO, y=TARGET, color=COL_GRUPO, text_auto=".2f", title=f"{TARGET} por grupo")

    fig3 = px.histogram(d, x=COL_NUM, color=d[TARGET].astype(str), barmode="overlay", title=f"Distribución de {COL_NUM}")

    return f"{len(d):,}", f"{d[TARGET].mean():.2f}", f"{d[COL_NUM].mean():.1f}", fig1, fig2, fig3


if __name__ == "__main__":
    app.run(debug=True)
    # En Jupyter: app.run(jupyter_mode="external")  y abrir http://127.0.0.1:8050
