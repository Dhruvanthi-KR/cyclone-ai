import sys
from pathlib import Path
import pytest

# Ensure root in sys.path
root = Path(__file__).resolve().parent.parent
if str(root) not in sys.path:
    sys.path.insert(0, str(root))

from ml.track_forecast import forecast_cyclone_track

def test_gru_multi_model_forecast():
    fixes = [
        {'iso_time': '2019-04-30 06:00:00', 'latitude': 12.3, 'longitude': 86.2, 'wind_speed_knots': 95.0, 'central_pressure_hpa': 965.0, 'dist2land_km': 430.0},
        {'iso_time': '2019-04-30 12:00:00', 'latitude': 12.8, 'longitude': 85.7, 'wind_speed_knots': 105.0, 'central_pressure_hpa': 955.0, 'dist2land_km': 390.0},
        {'iso_time': '2019-04-30 18:00:00', 'latitude': 13.4, 'longitude': 85.3, 'wind_speed_knots': 115.0, 'central_pressure_hpa': 945.0, 'dist2land_km': 360.0},
        {'iso_time': '2019-05-01 00:00:00', 'latitude': 14.1, 'longitude': 85.0, 'wind_speed_knots': 125.0, 'central_pressure_hpa': 938.0, 'dist2land_km': 330.0}
    ]

    for m in ['persistence', 'motion_vector', 'track_gru', 'ensemble']:
        res = forecast_cyclone_track(fixes, model_type=m)
        pts = res['forecast_points']
        fc_name = res['forecasting_model']
        p24 = pts[2] # 24h point
        assert res['status'] == 'success'
        assert len(pts) == 5
        assert p24['latitude'] > 12.0
        print(f"SUCCESS: Model '{m}' -> Forecaster: '{fc_name}' | Points={len(pts)} | +24h=({p24['latitude']}N, {p24['longitude']}E)")

if __name__ == '__main__':
    test_gru_multi_model_forecast()
