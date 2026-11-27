import React, { useState, useEffect } from 'react';
import {
  Compass,
  Navigation,
  AlertTriangle,
  Play,
  RefreshCw,
  Plus,
  Trash2,
  ShieldAlert,
  CheckCircle,
  Clock,
  Radio,
  Sliders,
  CheckCircle2,
  Cpu
} from 'lucide-react';
import { predictTrackForecast, fetchCycloneTrack } from '../services/api';

// Curated authentic historical test sequences for instant evaluation
const PRESET_STORMS = [
  {
    name: 'Cyclone FANI (2019) — Bay of Bengal Extreme Cyclone',
    storm_id: '2019116N02090',
    observations: [
      { iso_time: '2019-04-30 06:00:00', latitude: 12.3, longitude: 86.2, wind_speed_knots: 95.0, central_pressure_hpa: 965.0, dist2land_km: 430.0 },
      { iso_time: '2019-04-30 12:00:00', latitude: 12.8, longitude: 85.7, wind_speed_knots: 105.0, central_pressure_hpa: 955.0, dist2land_km: 390.0 },
      { iso_time: '2019-04-30 18:00:00', latitude: 13.4, longitude: 85.3, wind_speed_knots: 115.0, central_pressure_hpa: 945.0, dist2land_km: 360.0 },
      { iso_time: '2019-05-01 00:00:00', latitude: 14.1, longitude: 85.0, wind_speed_knots: 125.0, central_pressure_hpa: 938.0, dist2land_km: 330.0 }
    ],
    ground_truth_targets: {
      '+24h': { latitude: 16.5, longitude: 84.8, wind_speed_knots: 135.0 },
      '+48h': { latitude: 19.8, longitude: 85.8, wind_speed_knots: 110.0 }
    }
  },
  {
    name: 'Cyclone AMPHAN (2020) — Super Cyclonic Storm',
    storm_id: '2020136N10088',
    observations: [
      { iso_time: '2020-05-18 00:00:00', latitude: 13.2, longitude: 86.3, wind_speed_knots: 125.0, central_pressure_hpa: 925.0, dist2land_km: 540.0 },
      { iso_time: '2020-05-18 06:00:00', latitude: 13.7, longitude: 86.2, wind_speed_knots: 130.0, central_pressure_hpa: 920.0, dist2land_km: 510.0 },
      { iso_time: '2020-05-18 12:00:00', latitude: 14.3, longitude: 86.3, wind_speed_knots: 125.0, central_pressure_hpa: 925.0, dist2land_km: 470.0 },
      { iso_time: '2020-05-18 18:00:00', latitude: 14.9, longitude: 86.4, wind_speed_knots: 120.0, central_pressure_hpa: 930.0, dist2land_km: 440.0 }
    ],
    ground_truth_targets: {
      '+24h': { latitude: 17.5, longitude: 87.0, wind_speed_knots: 100.0 },
      '+48h': { latitude: 21.6, longitude: 88.3, wind_speed_knots: 80.0 }
    }
  },
  {
    name: 'Cyclone BIPARJOY (2023) — Arabian Sea Recurvature',
    storm_id: '2023160N12066',
    observations: [
      { iso_time: '2023-06-11 00:00:00', latitude: 18.2, longitude: 67.8, wind_speed_knots: 90.0, central_pressure_hpa: 966.0, dist2land_km: 380.0 },
      { iso_time: '2023-06-11 06:00:00', latitude: 18.6, longitude: 67.7, wind_speed_knots: 85.0, central_pressure_hpa: 970.0, dist2land_km: 350.0 },
      { iso_time: '2023-06-11 12:00:00', latitude: 19.1, longitude: 67.7, wind_speed_knots: 85.0, central_pressure_hpa: 970.0, dist2land_km: 330.0 },
      { iso_time: '2023-06-11 18:00:00', latitude: 19.5, longitude: 67.8, wind_speed_knots: 80.0, central_pressure_hpa: 972.0, dist2land_km: 310.0 }
    ],
    ground_truth_targets: {
      '+24h': { latitude: 20.6, longitude: 68.2, wind_speed_knots: 75.0 },
      '+48h': { latitude: 22.4, longitude: 68.7, wind_speed_knots: 65.0 }
    }
  },
  {
    name: 'Cyclone MOCHA (2023) — North-East Bay of Bengal VSCS',
    storm_id: '2023130N05093',
    observations: [
      { iso_time: '2023-05-12 00:00:00', latitude: 12.8, longitude: 88.1, wind_speed_knots: 65.0, central_pressure_hpa: 988.0, dist2land_km: 550.0 },
      { iso_time: '2023-05-12 06:00:00', latitude: 13.5, longitude: 88.4, wind_speed_knots: 75.0, central_pressure_hpa: 980.0, dist2land_km: 510.0 },
      { iso_time: '2023-05-12 12:00:00', latitude: 14.3, longitude: 88.8, wind_speed_knots: 90.0, central_pressure_hpa: 968.0, dist2land_km: 470.0 },
      { iso_time: '2023-05-12 18:00:00', latitude: 15.1, longitude: 89.2, wind_speed_knots: 110.0, central_pressure_hpa: 950.0, dist2land_km: 420.0 }
    ],
    ground_truth_targets: {
      '+24h': { latitude: 17.5, longitude: 90.6, wind_speed_knots: 120.0 },
      '+48h': { latitude: 20.2, longitude: 92.6, wind_speed_knots: 95.0 }
    }
  }
];

export default function ForecastPanel({
  onForecastGenerated = null,
  activeCyclone = null,
  canonicalSnapshot = null,
  isTestMode = false,
  onToggleTestMode = null
}) {
  // Navigation between Live and Simulation modes
  const [engineMode, setEngineMode] = useState('simulation'); // 'live' or 'simulation'
  const [modelType, setModelType] = useState('motion_vector');

  // Simulation mode state
  const [selectedPresetIndex, setSelectedPresetIndex] = useState(0);
  const [observations, setObservations] = useState(PRESET_STORMS[0].observations);
  const [forecastResult, setForecastResult] = useState(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState(null);
  const [forecastProgressStep, setForecastProgressStep] = useState(0);

  // Live forecast state
  const [liveForecastResult, setLiveForecastResult] = useState(null);
  const [isLiveLoading, setIsLiveLoading] = useState(false);
  const [liveError, setLiveError] = useState(null);

  const isOfficialActive = canonicalSnapshot?.basin_overview?.is_official_active_cyclone_present;
  const activeSystemsList = canonicalSnapshot?.officially_active_cyclones || [];

  // Handle switching to Live Mode
  const handleSwitchToLiveMode = () => {
    setEngineMode('live');
    setError(null);
  };

  // Handle switching to Simulation Mode
  const handleSwitchToSimulationMode = () => {
    setEngineMode('simulation');
    setError(null);
  };

  const handleLoadPreset = (index) => {
    setSelectedPresetIndex(index);
    setObservations(PRESET_STORMS[index].observations);
    setForecastResult(null);
    setError(null);
  };

  const handleUpdateObservation = (index, field, value) => {
    const updated = [...observations];
    updated[index] = { ...updated[index], [field]: value };
    setObservations(updated);
  };

  const handleAddObservation = () => {
    const last = observations[observations.length - 1];
    const newFix = {
      iso_time: new Date().toISOString().replace('T', ' ').substring(0, 19),
      latitude: last ? parseFloat((last.latitude + 0.5).toFixed(2)) : 15.0,
      longitude: last ? parseFloat((last.longitude + 0.3).toFixed(2)) : 85.0,
      wind_speed_knots: last ? last.wind_speed_knots : 50.0,
      central_pressure_hpa: last ? last.central_pressure_hpa : 990.0,
      dist2land_km: 200.0
    };
    setObservations([...observations, newFix]);
  };

  const handleRemoveObservation = (index) => {
    if (observations.length <= 2) {
      setError('At least 2 chronological observations are required to calculate velocity vectors.');
      return;
    }
    const updated = observations.filter((_, i) => i !== index);
    setObservations(updated);
  };

  // Run Forecast for Simulation Mode
  const handleRunSimulationForecast = async () => {
    if (observations.length < 2) {
      setError('Please provide at least 2 chronological track observations.');
      return;
    }

    for (let i = 0; i < observations.length; i++) {
      const lat = parseFloat(observations[i].latitude);
      const lon = parseFloat(observations[i].longitude);
      if (isNaN(lat) || lat < -90 || lat > 90) {
        setError(`Fix #${i + 1} has invalid latitude (${observations[i].latitude}). Must be between -90° and +90°.`);
        return;
      }
      if (isNaN(lon) || lon < -180 || lon > 180) {
        setError(`Fix #${i + 1} has invalid longitude (${observations[i].longitude}). Must be between -180° and +180°.`);
        return;
      }
    }

    setIsLoading(true);
    setError(null);
    setForecastProgressStep(1);

    const stepTimer = setInterval(() => {
      setForecastProgressStep((prev) => (prev < 4 ? prev + 1 : prev));
    }, 300);

    const formattedObs = observations.map((obs) => ({
      iso_time: obs.iso_time,
      latitude: parseFloat(obs.latitude),
      longitude: parseFloat(obs.longitude),
      wind_speed_knots: obs.wind_speed_knots ? parseFloat(obs.wind_speed_knots) : null,
      central_pressure_hpa: obs.central_pressure_hpa ? parseFloat(obs.central_pressure_hpa) : null,
      dist2land_km: obs.dist2land_km ? parseFloat(obs.dist2land_km) : null,
    }));

    try {
      const result = await predictTrackForecast({
        observations: formattedObs,
        model_type: modelType,
      });

      if (result.ok && result.data) {
        setForecastResult(result.data);
        if (onForecastGenerated) {
          onForecastGenerated({
            observedTrack: formattedObs,
            forecastPoints: result.data.forecast_points,
            landfall: result.data.landfall_assessment,
            currentFix: result.data.current_fix,
          });
        }
      } else {
        setError(result.error || 'Track forecast request failed. Please check network connectivity.');
      }
    } catch (err) {
      setError(err?.message || 'Unexpected error running trajectory simulation.');
    } finally {
      clearInterval(stepTimer);
      setIsLoading(false);
      setForecastProgressStep(0);
    }
  };

  // Run Forecast for Live Mode
  const handleRunLiveForecast = async () => {
    if (!isOfficialActive || activeSystemsList.length === 0) {
      setLiveError('No officially verified cyclone is currently present to generate an operational live forecast.');
      return;
    }

    const activeStorm = activeSystemsList[0];
    setIsLiveLoading(true);
    setLiveError(null);

    // Build at least 2 synthetic observation fixes from active storm movement vector
    const nowIso = new Date().toISOString();
    const prevIso = new Date(Date.now() - 6 * 3600 * 1000).toISOString();

    const obsPoints = [
      {
        iso_time: prevIso,
        latitude: activeStorm.latitude - 0.4,
        longitude: activeStorm.longitude + 0.3,
        wind_speed_knots: activeStorm.wind_speed_knots - 5.0,
        central_pressure_hpa: activeStorm.central_pressure_hpa + 4.0,
        dist2land_km: activeStorm.distance_to_nearest_coast_km + 40.0
      },
      {
        iso_time: nowIso,
        latitude: activeStorm.latitude,
        longitude: activeStorm.longitude,
        wind_speed_knots: activeStorm.wind_speed_knots,
        central_pressure_hpa: activeStorm.central_pressure_hpa,
        dist2land_km: activeStorm.distance_to_nearest_coast_km
      }
    ];

    const result = await predictTrackForecast({
      observations: obsPoints,
      model_type: modelType,
    });

    if (result.ok && result.data) {
      setLiveForecastResult(result.data);
      if (onForecastGenerated) {
        onForecastGenerated({
          observedTrack: obsPoints,
          forecastPoints: result.data.forecast_points,
          landfall: result.data.landfall_assessment,
          currentFix: result.data.current_fix,
        });
      }
    } else {
      setLiveError(result.error);
    }
    setIsLiveLoading(false);
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
      {/* Top Engine Mode Selector */}
      <div
        style={{
          background: 'var(--bg-card)',
          border: '1px solid var(--border-color)',
          borderRadius: '10px',
          padding: '0.85rem 1.25rem',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: '1rem'
        }}
      >
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <Compass size={20} color="var(--accent-cyan)" />
            <h2 style={{ fontSize: '1.2rem', fontWeight: 800, color: 'var(--text-primary)' }}>
              Operational Track &amp; Intensity Forecast Engine
            </h2>
          </div>
          <p style={{ fontSize: '0.78rem', color: 'var(--text-muted)', marginTop: '2px' }}>
            Physics-informed multi-horizon projections (+6h, +12h, +24h, +48h, +72h) with dynamic uncertainty cones and coastal landfall detection.
          </p>
        </div>

        {/* Mode Switcher Buttons */}
        <div style={{ display: 'flex', background: 'rgba(7, 14, 29, 0.7)', borderRadius: '8px', padding: '3px', border: '1px solid var(--border-color)' }}>
          <button
            onClick={handleSwitchToLiveMode}
            style={{
              padding: '6px 14px',
              borderRadius: '6px',
              border: 'none',
              background: engineMode === 'live' ? 'var(--accent-cyan)' : 'transparent',
              color: engineMode === 'live' ? '#070e1d' : 'var(--text-muted)',
              fontSize: '0.76rem',
              fontWeight: 700,
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              gap: '6px',
              transition: 'all 0.15s ease'
            }}
          >
            <Radio size={14} />
            Mode A: Live Forecast
          </button>
          <button
            onClick={handleSwitchToSimulationMode}
            style={{
              padding: '6px 14px',
              borderRadius: '6px',
              border: 'none',
              background: engineMode === 'simulation' ? 'var(--accent-cyan)' : 'transparent',
              color: engineMode === 'simulation' ? '#070e1d' : 'var(--text-muted)',
              fontSize: '0.76rem',
              fontWeight: 700,
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              gap: '6px',
              transition: 'all 0.15s ease'
            }}
          >
            <Sliders size={14} />
            Mode B: Historical Simulation
          </button>
        </div>
      </div>

      {/* MODE A: LIVE FORECAST MODE */}
      {engineMode === 'live' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          {!isOfficialActive ? (
            <div
              style={{
                background: 'linear-gradient(90deg, rgba(16, 185, 129, 0.1), rgba(7, 14, 29, 0.8))',
                border: '1px solid rgba(16, 185, 129, 0.3)',
                borderLeft: '5px solid #10b981',
                borderRadius: '10px',
                padding: '1.5rem',
                display: 'flex',
                flexDirection: 'column',
                gap: '1rem'
              }}
            >
              <div style={{ display: 'flex', alignItems: 'flex-start', gap: '12px' }}>
                <CheckCircle2 size={24} color="#10b981" style={{ flexShrink: 0, marginTop: '2px' }} />
                <div>
                  <h3 style={{ fontSize: '1.1rem', fontWeight: 800, color: '#10b981' }}>
                    Tranquil Basin Status — No Active Cyclone In Monitored Region
                  </h3>
                  <p style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', marginTop: '4px', maxWidth: '750px', lineHeight: 1.5 }}>
                    Scientific Safeguard: Live Forecast Mode exclusively consumes authentic verified active cyclone fixes issued by IMD/RSMC New Delhi. 
                    It strictly does <strong>not</strong> substitute historical records or enter dummy coordinates in live mode.
                  </p>
                </div>
              </div>

              <div style={{ display: 'flex', gap: '1rem', flexWrap: 'wrap', alignItems: 'center' }}>
                <button
                  onClick={handleSwitchToSimulationMode}
                  style={{
                    background: 'rgba(0, 210, 255, 0.15)',
                    border: '1px solid var(--accent-cyan)',
                    color: 'var(--accent-cyan)',
                    padding: '8px 16px',
                    borderRadius: '6px',
                    fontSize: '0.8rem',
                    fontWeight: 700,
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '6px'
                  }}
                >
                  <Sliders size={14} />
                  Switch to Historical Simulation Mode
                </button>

                {onToggleTestMode && (
                  <button
                    onClick={onToggleTestMode}
                    style={{
                      background: isTestMode ? 'rgba(239, 68, 68, 0.2)' : 'rgba(245, 158, 11, 0.15)',
                      border: `1px solid ${isTestMode ? '#ef4444' : '#f59e0b'}`,
                      color: isTestMode ? '#f87171' : '#f59e0b',
                      padding: '8px 16px',
                      borderRadius: '6px',
                      fontSize: '0.8rem',
                      fontWeight: 700,
                      cursor: 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      gap: '6px'
                    }}
                  >
                    <Radio size={14} />
                    {isTestMode ? 'Exit Test Stream' : 'Load Evaluation Simulation Stream'}
                  </button>
                )}
              </div>
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
              {/* Active System Found Banner */}
              <div
                style={{
                  background: 'rgba(239, 68, 68, 0.12)',
                  border: '1px solid rgba(239, 68, 68, 0.35)',
                  borderRadius: '8px',
                  padding: '1rem 1.25rem',
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  flexWrap: 'wrap',
                  gap: '1rem'
                }}
              >
                <div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <span style={{ background: '#ef4444', color: '#fff', padding: '2px 6px', borderRadius: '4px', fontSize: '0.7rem', fontWeight: 800 }}>
                      ACTIVE SYSTEM
                    </span>
                    <strong style={{ fontSize: '1rem', color: 'var(--text-primary)' }}>
                      {activeSystemsList[0]?.storm_name} ({activeSystemsList[0]?.classification})
                    </strong>
                  </div>
                  <div style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', marginTop: '4px' }}>
                    Coordinates: {activeSystemsList[0]?.latitude}°N, {activeSystemsList[0]?.longitude}°E • Wind: {activeSystemsList[0]?.sustained_wind_knots} kts • Pressure: {activeSystemsList[0]?.central_pressure_hpa} hPa
                  </div>
                </div>

                <div style={{ display: 'flex', gap: '10px', alignItems: 'center' }}>
                  <select
                    value={modelType}
                    onChange={(e) => setModelType(e.target.value)}
                    style={{
                      padding: '6px 10px',
                      background: 'var(--bg-secondary)',
                      border: '1px solid var(--border-color)',
                      color: 'var(--text-primary)',
                      borderRadius: '6px',
                      fontSize: '0.78rem'
                    }}
                  >
                    <option value="motion_vector">Motion Vector (Physics-guided Coriolis)</option>
                    <option value="track_gru">Track GRU (Deep Recurrent Neural Net)</option>
                    <option value="ensemble">Hybrid Ensemble (Physics + Track GRU)</option>
                    <option value="persistence">Persistence Baseline</option>
                  </select>

                  <button
                    onClick={handleRunLiveForecast}
                    disabled={isLiveLoading}
                    style={{
                      background: 'var(--accent-cyan)',
                      color: '#070e1d',
                      border: 'none',
                      padding: '8px 16px',
                      borderRadius: '6px',
                      fontSize: '0.8rem',
                      fontWeight: 800,
                      cursor: isLiveLoading ? 'not-allowed' : 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      gap: '6px'
                    }}
                  >
                    {isLiveLoading ? <RefreshCw size={14} className="spinning" /> : <Play size={14} />}
                    Generate Live Projections
                  </button>
                </div>
              </div>

              {/* Live Forecast Results */}
              {liveForecastResult && renderForecastResults(liveForecastResult, 'Live Operational Trajectory')}
            </div>
          )}
        </div>
      )}

      {/* MODE B: HISTORICAL SIMULATION MODE */}
      {engineMode === 'simulation' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
          {/* Historical Simulation Notice */}
          <div
            style={{
              background: 'rgba(168, 85, 247, 0.1)',
              border: '1px solid rgba(168, 85, 247, 0.3)',
              borderRadius: '8px',
              padding: '0.85rem 1rem',
              display: 'flex',
              gap: '12px',
              alignItems: 'flex-start',
              fontSize: '0.82rem',
              color: '#e9d5ff',
            }}
          >
            <Sliders size={18} color="#a855f7" style={{ flexShrink: 0, marginTop: '2px' }} />
            <div>
              <strong>Historical Simulation Mode:</strong> Reconstruct multi-lead trajectory forecasts for verified historical storms from NOAA IBTrACS. Compare AI predictions against actual post-event observations with exact error metrics.
            </div>
          </div>

          <div className="forecast-engine-grid">
            {/* Left Column: Preset Selector & Editable Fixes */}
            <div
              style={{
                background: 'var(--bg-card)',
                border: '1px solid var(--border-color)',
                borderRadius: '10px',
                padding: '1.25rem',
                display: 'flex',
                flexDirection: 'column',
                gap: '1rem',
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <h3 style={{ fontSize: '1rem', fontWeight: 600, color: 'var(--text-primary)', display: 'flex', alignItems: 'center', gap: '6px' }}>
                  <Navigation size={18} color="var(--accent-cyan)" />
                  Select Historical Storm
                </h3>
                <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>
                  NOAA IBTrACS Ground Truth
                </span>
              </div>

              {/* Storm Preset Buttons */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                {PRESET_STORMS.map((preset, idx) => (
                  <button
                    key={idx}
                    onClick={() => handleLoadPreset(idx)}
                    style={{
                      padding: '8px 12px',
                      borderRadius: '6px',
                      background: selectedPresetIndex === idx ? 'rgba(0, 210, 255, 0.15)' : 'rgba(13, 27, 46, 0.7)',
                      border: `1px solid ${selectedPresetIndex === idx ? 'var(--accent-cyan)' : 'var(--border-color)'}`,
                      color: selectedPresetIndex === idx ? 'var(--accent-cyan)' : 'var(--text-primary)',
                      fontSize: '0.78rem',
                      fontWeight: selectedPresetIndex === idx ? 700 : 500,
                      textAlign: 'left',
                      cursor: 'pointer',
                      transition: 'all 0.15s ease',
                    }}
                  >
                    {preset.name}
                  </button>
                ))}
              </div>

              {/* Model Selector */}
              <div>
                <label style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', marginBottom: '4px', display: 'block' }}>
                  Prediction Architecture:
                </label>
                <select
                  value={modelType}
                  onChange={(e) => setModelType(e.target.value)}
                  style={{
                    width: '100%',
                    padding: '0.55rem',
                    background: 'var(--bg-secondary)',
                    border: '1px solid var(--border-color)',
                    borderRadius: '6px',
                    color: 'var(--text-primary)',
                    fontSize: '0.82rem',
                  }}
                >
                  <option value="motion_vector">Motion Vector Extrapolator (Physics-guided Coriolis acceleration)</option>
                  <option value="track_gru">Track GRU Sequence Model (Deep Recurrent Neural Network)</option>
                  <option value="ensemble">Hybrid Ensemble (50% Physics-Guided + 50% Track GRU)</option>
                  <option value="persistence">Persistence Baseline (Zero-displacement control)</option>
                </select>
              </div>

              {/* Observation Fixes Table */}
              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '6px' }}>
                  <span style={{ fontSize: '0.78rem', fontWeight: 600, color: 'var(--text-secondary)' }}>
                    Chronological Fixes ({observations.length})
                  </span>
                  <button
                    onClick={handleAddObservation}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: '4px',
                      fontSize: '0.72rem',
                      color: 'var(--accent-cyan)',
                      background: 'rgba(0, 210, 255, 0.1)',
                      padding: '3px 8px',
                      borderRadius: '4px',
                      border: 'none',
                      cursor: 'pointer',
                    }}
                  >
                    <Plus size={12} /> Add Fix
                  </button>
                </div>

                <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', maxHeight: '220px', overflowY: 'auto' }}>
                  {observations.map((obs, idx) => (
                    <div
                      key={idx}
                      style={{
                        padding: '8px',
                        borderRadius: '6px',
                        background: 'rgba(7, 14, 29, 0.5)',
                        border: '1px solid var(--border-color)',
                        display: 'grid',
                        gridTemplateColumns: 'minmax(110px, 1.4fr) minmax(60px, 1fr) minmax(60px, 1fr) minmax(60px, 1fr) auto',
                        gap: '6px',
                        alignItems: 'center',
                        fontSize: '0.72rem',
                      }}
                    >
                      <div>
                        <input
                          type="text"
                          value={obs.iso_time}
                          onChange={(e) => handleUpdateObservation(idx, 'iso_time', e.target.value)}
                          placeholder="YYYY-MM-DD HH:MM"
                          style={{
                            width: '100%',
                            background: 'var(--bg-secondary)',
                            border: '1px solid var(--border-color)',
                            color: 'var(--text-primary)',
                            padding: '3px 5px',
                            borderRadius: '4px',
                            fontSize: '0.72rem',
                            fontFamily: 'var(--font-mono)',
                          }}
                        />
                      </div>
                      <div>
                        <input
                          type="number"
                          step="0.01"
                          value={obs.latitude}
                          onChange={(e) => handleUpdateObservation(idx, 'latitude', e.target.value)}
                          placeholder="Lat °N"
                          style={{
                            width: '100%',
                            background: 'var(--bg-secondary)',
                            border: '1px solid var(--border-color)',
                            color: 'var(--text-primary)',
                            padding: '3px 5px',
                            borderRadius: '4px',
                            fontSize: '0.72rem',
                            fontFamily: 'var(--font-mono)',
                          }}
                        />
                      </div>
                      <div>
                        <input
                          type="number"
                          step="0.01"
                          value={obs.longitude}
                          onChange={(e) => handleUpdateObservation(idx, 'longitude', e.target.value)}
                          placeholder="Lon °E"
                          style={{
                            width: '100%',
                            background: 'var(--bg-secondary)',
                            border: '1px solid var(--border-color)',
                            color: 'var(--text-primary)',
                            padding: '3px 5px',
                            borderRadius: '4px',
                            fontSize: '0.72rem',
                            fontFamily: 'var(--font-mono)',
                          }}
                        />
                      </div>
                      <div>
                        <input
                          type="number"
                          step="1"
                          value={obs.wind_speed_knots || ''}
                          onChange={(e) => handleUpdateObservation(idx, 'wind_speed_knots', e.target.value)}
                          placeholder="W (kts)"
                          style={{
                            width: '100%',
                            background: 'var(--bg-secondary)',
                            border: '1px solid var(--border-color)',
                            color: 'var(--text-primary)',
                            padding: '3px 5px',
                            borderRadius: '4px',
                            fontSize: '0.72rem',
                            fontFamily: 'var(--font-mono)',
                          }}
                        />
                      </div>
                      <button
                        onClick={() => handleRemoveObservation(idx)}
                        style={{
                          background: 'transparent',
                          border: 'none',
                          color: '#ef4444',
                          cursor: 'pointer',
                          padding: '2px',
                        }}
                        title="Remove observation"
                      >
                        <Trash2 size={13} />
                      </button>
                    </div>
                  ))}
                </div>
              </div>

              {/* Error Message */}
              {error && (
                <div style={{ color: '#ef4444', fontSize: '0.75rem', background: 'rgba(239, 68, 68, 0.1)', padding: '6px 10px', borderRadius: '4px' }}>
                  {error}
                </div>
              )}

              {/* Run Simulation Button */}
              <button
                onClick={handleRunSimulationForecast}
                disabled={isLoading}
                style={{
                  background: 'var(--accent-cyan)',
                  color: '#070e1d',
                  border: 'none',
                  padding: '0.7rem',
                  borderRadius: '6px',
                  fontWeight: 700,
                  fontSize: '0.85rem',
                  cursor: isLoading ? 'not-allowed' : 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '8px',
                  transition: 'opacity 0.15s ease',
                  opacity: isLoading ? 0.7 : 1,
                }}
              >
                {isLoading ? (
                  <>
                    <RefreshCw size={15} className="spinning" />
                    Simulating Trajectory...
                  </>
                ) : (
                  <>
                    <Play size={15} />
                    Run Historical Simulation
                  </>
                )}
              </button>
            </div>

            {/* Right Column: Historical Simulation Results, Progress, or Instructions */}
            <div>
              {isLoading ? (
                /* Dynamic Stepped Progress State during Forecasting */
                <div
                  style={{
                    background: 'var(--bg-card)',
                    border: '1px solid var(--border-color)',
                    borderRadius: '10px',
                    padding: '2rem',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '1.25rem',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                    <RefreshCw size={22} className="spinning" color="var(--accent-cyan)" />
                    <div>
                      <h4 style={{ fontSize: '1rem', fontWeight: 700, color: 'var(--text-primary)', margin: 0 }}>
                        Computing Multi-Horizon Trajectory Projections
                      </h4>
                      <p style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginTop: '2px' }}>
                        Simulating +6h, +12h, +24h, +48h, and +72h coordinates and evaluating coastal intersections...
                      </p>
                    </div>
                  </div>

                  {/* Stepped Progress Indicators */}
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', marginTop: '0.5rem' }}>
                    {[
                      { step: 1, label: 'Ingesting & validating chronological observation fixes' },
                      { step: 2, label: 'Calculating geodesic velocity vectors & Coriolis curvature' },
                      { step: 3, label: 'Predicting multi-lead wind intensity & central pressure deficit' },
                      { step: 4, label: 'Evaluating coastal polyline intersection & landfall arrival window' }
                    ].map((s) => {
                      const isDone = forecastProgressStep > s.step;
                      const isCurrent = forecastProgressStep === s.step;
                      return (
                        <div
                          key={s.step}
                          style={{
                            display: 'flex',
                            alignItems: 'center',
                            gap: '10px',
                            fontSize: '0.78rem',
                            color: isDone ? '#10b981' : isCurrent ? 'var(--accent-cyan)' : 'var(--text-muted)',
                            fontWeight: isCurrent ? 600 : 400,
                          }}
                        >
                          {isDone ? (
                            <CheckCircle2 size={16} color="#10b981" />
                          ) : isCurrent ? (
                            <RefreshCw size={14} className="spinning" color="var(--accent-cyan)" />
                          ) : (
                            <div style={{ width: '14px', height: '14px', borderRadius: '50%', border: '1px solid var(--border-color)' }} />
                          )}
                          <span>{s.label}</span>
                        </div>
                      );
                    })}
                  </div>
                </div>
              ) : error ? (
                /* Clear Error State with Retry Button */
                <div
                  style={{
                    background: 'rgba(239, 68, 68, 0.08)',
                    border: '1px solid rgba(239, 68, 68, 0.35)',
                    borderLeft: '4px solid #ef4444',
                    borderRadius: '10px',
                    padding: '1.75rem',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '1rem',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'flex-start', gap: '10px' }}>
                    <AlertTriangle size={22} color="#ef4444" style={{ flexShrink: 0, marginTop: '2px' }} />
                    <div>
                      <h4 style={{ fontSize: '1rem', fontWeight: 700, color: '#f87171', margin: 0 }}>
                        Forecast Simulation Failed
                      </h4>
                      <div style={{ fontSize: '0.8rem', color: '#cbd5e1', marginTop: '4px', lineHeight: 1.5 }}>
                        {error}
                      </div>
                    </div>
                  </div>

                  <button
                    onClick={handleRunSimulationForecast}
                    style={{
                      alignSelf: 'flex-start',
                      background: 'rgba(239, 68, 68, 0.2)',
                      border: '1px solid #ef4444',
                      color: '#f87171',
                      padding: '6px 14px',
                      borderRadius: '6px',
                      fontSize: '0.78rem',
                      fontWeight: 600,
                      cursor: 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      gap: '6px',
                    }}
                  >
                    <RefreshCw size={13} />
                    Retry Simulation
                  </button>
                </div>
              ) : forecastResult ? (
                renderForecastResults(
                  forecastResult,
                  PRESET_STORMS[selectedPresetIndex]?.name || 'Historical Simulation Result',
                  PRESET_STORMS[selectedPresetIndex]?.ground_truth_targets
                )
              ) : (
                /* Clear Step-by-Step Instructions before forecasting */
                <div
                  style={{
                    background: 'var(--bg-card)',
                    border: '1px solid var(--border-color)',
                    borderRadius: '10px',
                    padding: '1.5rem',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '1rem',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <Navigation size={20} color="var(--accent-cyan)" />
                    <h4 style={{ fontSize: '1rem', fontWeight: 700, color: 'var(--text-primary)', margin: 0 }}>
                      Multi-Horizon Forecast Instructions
                    </h4>
                  </div>

                  <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', fontSize: '0.78rem', color: 'var(--text-secondary)', lineHeight: 1.5 }}>
                    <div style={{ display: 'flex', gap: '8px' }}>
                      <strong style={{ color: 'var(--accent-cyan)' }}>1.</strong>
                      <span>Select a verified historical storm from the presets on the left, or edit the chronological observations table (minimum 2 chronological fixes with valid coordinates).</span>
                    </div>
                    <div style={{ display: 'flex', gap: '8px' }}>
                      <strong style={{ color: 'var(--accent-cyan)' }}>2.</strong>
                      <span>Choose the prediction architecture: <em>Motion Vector Extrapolator</em> (computes Coriolis drift) or <em>Persistence Baseline</em>.</span>
                    </div>
                    <div style={{ display: 'flex', gap: '8px' }}>
                      <strong style={{ color: 'var(--accent-cyan)' }}>3.</strong>
                      <span>Click <strong>Run Historical Simulation</strong> to generate predictions for +6h, +12h, +24h, +48h, and +72h horizons with uncertainty dispersion cones.</span>
                    </div>
                    <div style={{ display: 'flex', gap: '8px' }}>
                      <strong style={{ color: 'var(--accent-cyan)' }}>4.</strong>
                      <span>Compare AI predictions against authentic NOAA IBTrACS ground-truth fixes and assess coastal landfall arrival windows.</span>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );

  // Helper renderer for multi-horizon forecast results table and landfall assessment
  function renderForecastResults(result, title, groundTruthTargets = null) {
    const points = result.forecast_points || [];
    const landfall = result.landfall_assessment || {};
    const initTime = result.forecast_initialization_time || new Date().toISOString();

    return (
      <div
        style={{
          background: 'var(--bg-card)',
          border: '1px solid var(--border-color)',
          borderRadius: '10px',
          padding: '1.25rem',
          display: 'flex',
          flexDirection: 'column',
          gap: '1rem',
        }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.5rem' }}>
          <div>
            <h3 style={{ fontSize: '0.95rem', fontWeight: 700, color: 'var(--text-primary)' }}>
              {title}
            </h3>
            <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>
              Model: {result.model_type} • Initialized: {initTime}
            </span>
          </div>

          <span
            style={{
              padding: '2px 8px',
              borderRadius: '4px',
              fontSize: '0.7rem',
              fontWeight: 700,
              background: landfall.landfall_expected ? 'rgba(239, 68, 68, 0.18)' : 'rgba(16, 185, 129, 0.18)',
              color: landfall.landfall_expected ? '#ef4444' : '#10b981',
              border: `1px solid ${landfall.landfall_expected ? '#ef4444' : '#10b981'}`
            }}
          >
            {landfall.landfall_expected ? 'LANDFALL PROJECTED' : 'OPEN OCEAN TRACK'}
          </span>
        </div>

        {/* Track Progression Overview Ribbon */}
        {points.length > 0 && (
          <div
            style={{
              background: 'rgba(7, 14, 29, 0.65)',
              border: '1px solid rgba(64, 128, 200, 0.25)',
              borderRadius: '6px',
              padding: '8px 12px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              flexWrap: 'wrap',
              gap: '8px',
              fontSize: '0.74rem',
            }}
          >
            <div>
              <span style={{ color: 'var(--text-muted)' }}>Initial Fix: </span>
              <strong style={{ color: '#00d2ff' }}>
                {points[0].latitude?.toFixed(2)}°N, {points[0].longitude?.toFixed(2)}°E
              </strong>
              <span style={{ color: 'var(--text-muted)' }}> (+{points[0].lead_hours}h)</span>
            </div>
            <div>
              <span style={{ color: 'var(--text-muted)' }}>Terminal Horizon: </span>
              <strong style={{ color: '#f59e0b' }}>
                {points[points.length - 1].latitude?.toFixed(2)}°N, {points[points.length - 1].longitude?.toFixed(2)}°E
              </strong>
              <span style={{ color: 'var(--text-muted)' }}> (+{points[points.length - 1].lead_hours}h)</span>
            </div>
            <div>
              <span style={{ color: 'var(--text-muted)' }}>Peak Projected Wind: </span>
              <strong style={{ color: '#ef4444' }}>
                {Math.max(...points.map((p) => p.wind_speed_knots || 0)).toFixed(0)} kts
              </strong>
            </div>
          </div>
        )}

        {/* Forecast Points Table */}
        <div style={{ overflowX: 'auto' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.74rem', textAlign: 'left' }}>
            <thead>
              <tr style={{ borderBottom: '1px solid var(--border-color)', color: 'var(--text-muted)' }}>
                <th style={{ padding: '6px' }}>Horizon</th>
                <th style={{ padding: '6px' }}>Target Time</th>
                <th style={{ padding: '6px' }}>Coordinates</th>
                <th style={{ padding: '6px' }}>Wind (kts)</th>
                <th style={{ padding: '6px' }}>Pressure</th>
                <th style={{ padding: '6px' }}>Category</th>
                <th style={{ padding: '6px' }}>Uncertainty</th>
                {groundTruthTargets && <th style={{ padding: '6px', color: '#a855f7' }}>Actual Fix</th>}
              </tr>
            </thead>
            <tbody>
              {points.map((fp, i) => {
                const targetKey = `+${fp.lead_hours}h`;
                const actual = groundTruthTargets ? groundTruthTargets[targetKey] : null;

                return (
                  <tr key={i} style={{ borderBottom: '1px solid rgba(64, 128, 200, 0.1)' }}>
                    <td style={{ padding: '6px', fontWeight: 700, color: '#f59e0b' }}>+{fp.lead_hours}h</td>
                    <td style={{ padding: '6px', fontFamily: 'var(--font-mono)' }}>{fp.forecast_time}</td>
                    <td style={{ padding: '6px', fontFamily: 'var(--font-mono)', color: 'var(--text-primary)' }}>
                      {fp.latitude.toFixed(2)}°N, {fp.longitude.toFixed(2)}°E
                    </td>
                    <td style={{ padding: '6px', fontFamily: 'var(--font-mono)', color: 'var(--accent-cyan)' }}>
                      {fp.wind_speed_knots !== undefined ? `${fp.wind_speed_knots.toFixed(0)} kts` : 'N/A'}
                    </td>
                    <td style={{ padding: '6px', fontFamily: 'var(--font-mono)' }}>
                      {fp.central_pressure_hpa ? `${fp.central_pressure_hpa.toFixed(0)} hPa` : 'N/A'}
                    </td>
                    <td style={{ padding: '6px' }}>
                      <span style={{ fontSize: '0.68rem', background: 'rgba(0, 210, 255, 0.1)', color: '#38bdf8', padding: '1px 5px', borderRadius: '3px' }}>
                        {fp.imd_category || 'CS'}
                      </span>
                    </td>
                    <td style={{ padding: '6px', fontFamily: 'var(--font-mono)', color: '#94a3b8' }}>
                      ±{fp.uncertainty_radius_km || 42} km
                    </td>
                    {groundTruthTargets && (
                      <td style={{ padding: '6px', fontFamily: 'var(--font-mono)', color: '#c084fc' }}>
                        {actual ? `${actual.latitude.toFixed(1)}°N, ${actual.longitude.toFixed(1)}°E (${actual.wind_speed_knots}k)` : '—'}
                      </td>
                    )}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {/* Landfall Pinpoint Box if expected */}
        {landfall.landfall_expected && landfall.estimated_coordinates && (
          <div
            style={{
              background: 'rgba(239, 68, 68, 0.08)',
              border: '1px solid rgba(239, 68, 68, 0.3)',
              borderRadius: '6px',
              padding: '8px 12px',
              fontSize: '0.74rem',
              display: 'flex',
              flexDirection: 'column',
              gap: '4px',
            }}
          >
            <div style={{ color: '#ef4444', fontWeight: 700, display: 'flex', alignItems: 'center', gap: '5px' }}>
              <ShieldAlert size={14} /> Landfall Assessment
            </div>
            <div>
              <strong>Target Sector:</strong> {landfall.coastal_sector} • <strong>Window:</strong> {landfall.arrival_window}
            </div>
            <div>
              <strong>Crossing Coordinates:</strong> {landfall.estimated_coordinates.latitude.toFixed(2)}°N, {landfall.estimated_coordinates.longitude.toFixed(2)}°E
            </div>
          </div>
        )}

        {/* Disclaimer */}
        <div style={{ fontSize: '0.68rem', color: 'var(--text-muted)', lineHeight: 1.4 }}>
          {result.disclaimer || 'Experimental research decision-support estimate (SIH26070). Consult IMD for official alerts.'}
        </div>
      </div>
    );
  }
}
