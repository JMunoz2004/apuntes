import requests

ejemplo = {
    "airline": "SkyLow", "origin": "MAD", "destination": "LHR", "scheduled_dep_hour": 19,
    "distance_km": 1260, "aircraft_type": "A320", "aircraft_age_years": 12, "seats": 180,
    "passengers": 170, "weather_origin": "Lluvia", "wind_speed_kmh": 30, "airport_congestion": 45,
    "scheduled_turnaround_min": 25, "prev_flight_delay_min": 40, "crew_change": 1,
}
r = requests.post("http://127.0.0.1:5000/predict", json=ejemplo)
print(r.status_code, r.json())
