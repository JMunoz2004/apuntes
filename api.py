# API REST con Flask que sirve el modelo
# 1) En el notebook guarda el modelo:
#       import joblib
#       joblib.dump({"modelo": modelo, "scaler": scaler, "columnas": list(X.columns)}, "modelo.pkl")
# 2) python api.py
# 3) Prueba con test_api.py
import joblib
import pandas as pd
from flask import Flask, jsonify, request

app = Flask(__name__)
paquete = joblib.load("modelo.pkl")
modelo, scaler, columnas = paquete["modelo"], paquete["scaler"], paquete["columnas"]


@app.route("/")
def inicio():
    return "API funcionando. Usa POST /predict"


@app.route("/predict", methods=["POST"])
def predict():
    """Entrada: JSON con los datos de un registro. Salida: JSON con la predicción."""
    datos = request.get_json()
    X = pd.get_dummies(pd.DataFrame([datos]), dtype=float)
    X = X.reindex(columns=columnas, fill_value=0)       # mismas columnas que en el entrenamiento
    X_s = scaler.transform(X)
    resultado = {"prediccion": float(modelo.predict(X_s)[0])}
    if hasattr(modelo, "predict_proba"):
        resultado["probabilidad"] = round(float(modelo.predict_proba(X_s)[0, 1]), 3)
    return jsonify(resultado)


if __name__ == "__main__":
    app.run(debug=True, port=5000)
