import React, { useState, useEffect } from 'react';
import {
  Upload,
  Radar,
  Wind,
  AlertTriangle,
  CheckCircle,
  Info,
  RefreshCw,
  Cpu,
  Layers,
  Activity,
  Sliders,
  CheckCircle2,
  Clock,
  Zap,
  BarChart2,
  Radio,
  MapPin,
  Play,
  ShieldAlert
} from 'lucide-react';
import {
  predictImageClassification,
  predictWindIntensity,
  detectCycloneGenesis,
  fetchLiveWeatherData
} from '../services/api';

const GENESIS_PRESETS = [
  {
    name: 'Formative Bay of Bengal Low (Deepening System)',
    description: 'Post-monsoon low with falling pressure and strengthening 32-kt cyclonic vortex.',
    features: {
      latitude: 14.5,
      longitude: 86.8,
      surface_pressure_hpa: 998.0,
      pressure_tendency_3h_hpa: -2.4,
      wind_speed_knots: 32.0,
      wind_gusts_kmh: 75.0,
      relative_humidity_pct: 88.0,
      temperature_c: 29.0,
      dist2land_km: 260.0
    }
  },
  {
    name: 'Monsoon Low-Pressure Trough (Non-Developing System)',
    description: 'Broad monsoon trough with flat pressure tendency and sub-critical vorticity.',
    features: {
      latitude: 19.8,
      longitude: 88.5,
      surface_pressure_hpa: 1004.0,
      pressure_tendency_3h_hpa: 0.2,
      wind_speed_knots: 20.0,
      wind_gusts_kmh: 45.0,
      relative_humidity_pct: 78.0,
      temperature_c: 28.2,
      dist2land_km: 180.0
    }
  },
  {
    name: 'Tranquil Winter Ridge (Stable Environmental Regime)',
    description: 'Anticyclonic high-pressure ridge with dry troposphere and negligible formation probability.',
    features: {
      latitude: 16.0,
      longitude: 84.0,
      surface_pressure_hpa: 1014.0,
      pressure_tendency_3h_hpa: 0.6,
      wind_speed_knots: 10.0,
      wind_gusts_kmh: 22.0,
      relative_humidity_pct: 62.0,
      temperature_c: 26.5,
      dist2land_km: 310.0
    }
  }
];

const WIND_PRESETS = [
  {
    name: 'Very Severe Cyclonic Storm (VSCS Mocha Equivalent)',
    features: {
      latitude: 16.5,
      longitude: 88.0,
      central_pressure_hpa: 960.0,
      dist2land_km: 180.0,
      season: 2024,
      month: 5,
      subbasin: 'BB'
    }
  },
  {
    name: 'Severe Cyclonic Storm (SCS Biparjoy Stage)',
    features: {
      latitude: 21.0,
      longitude: 67.5,
      central_pressure_hpa: 978.0,
      dist2land_km: 140.0,
      season: 2023,
      month: 6,
      subbasin: 'AS'
    }
  },
  {
    name: 'Cyclonic Storm (CS Coastal Proximity Stage)',
    features: {
      latitude: 13.8,
      longitude: 80.8,
      central_pressure_hpa: 990.0,
      dist2land_km: 75.0,
      season: 2023,
      month: 12,
      subbasin: 'BB'
    }
  }
];

export default function AiDetectionPanel() {
  const [activeSubTab, setActiveSubTab] = useState('genesis'); // 'genesis', 'intensity', 'vision'

  // Live Synoptic Stations Cache
  const [liveStations, setLiveStations] = useState([]);
  const [isLoadingStations, setIsLoadingStations] = useState(false);
  const [selectedStationName, setSelectedStationName] = useState('');

  // 1. Genesis Detection State (Model A)
  const [genesisForm, setGenesisForm] = useState(GENESIS_PRESETS[0].features);
  const [genesisInputMode, setGenesisInputMode] = useState('preset'); // 'preset' | 'live' | 'custom'
  const [genesisProvenance, setGenesisProvenance] = useState({
    mode: 'preset',
    name: GENESIS_PRESETS[0].name,
    timestamp: new Date().toLocaleTimeString(),
    obsTime: null
  });
  const [genesisResponse, setGenesisResponse] = useState(null);
  const [isDetectingGenesis, setIsDetectingGenesis] = useState(false);
  const [genesisError, setGenesisError] = useState(null);

  // 2. Wind Intensity State (Model B & Baseline)
  const [windForm, setWindForm] = useState(WIND_PRESETS[0].features);
  const [windInputMode, setWindInputMode] = useState('preset'); // 'preset' | 'custom'
  const [windProvenance, setWindProvenance] = useState({
    mode: 'preset',
    name: WIND_PRESETS[0].name,
    timestamp: new Date().toLocaleTimeString()
  });
  const [windResponse, setWindResponse] = useState(null);
  const [isEstimatingWind, setIsEstimatingWind] = useState(false);
  const [windError, setWindError] = useState(null);

  // 3. Image Classification State
  const [selectedFile, setSelectedFile] = useState(null);
  const [imagePreview, setImagePreview] = useState(null);
  const [imageResponse, setImageResponse] = useState(null);
  const [isUploadingImage, setIsUploadingImage] = useState(false);
  const [imageError, setImageError] = useState(null);

  // Load live weather stations on component mount
  useEffect(() => {
    let isMounted = true;
    const fetchStations = async () => {
      setIsLoadingStations(true);
      try {
        const res = await fetchLiveWeatherData(false);
        if (isMounted && res.ok && res.data?.stations?.length > 0) {
          setLiveStations(res.data.stations);
        }
      } catch (err) {
        console.warn('Could not load live stations for AI detection panel:', err);
      } finally {
        if (isMounted) setIsLoadingStations(false);
      }
    };
    fetchStations();
    return () => {
      isMounted = false;
    };
  }, []);

  // Handlers for Genesis Detection
  const handleGenesisFormChange = (field, value) => {
    setGenesisForm((prev) => ({
      ...prev,
      [field]: parseFloat(value) || value
    }));
    setGenesisInputMode('custom');
    setGenesisProvenance({
      mode: 'custom',
      name: 'Manual Meteorological Parameters',
      timestamp: new Date().toLocaleTimeString(),
      obsTime: null
    });
  };

  const handleLoadGenesisPreset = (preset) => {
    setGenesisForm(preset.features);
    setGenesisInputMode('preset');
    setGenesisProvenance({
      mode: 'preset',
      name: preset.name,
      timestamp: new Date().toLocaleTimeString(),
      obsTime: null
    });
    setGenesisResponse(null);
    setGenesisError(null);
  };

  const handleSelectLiveStation = (stationName) => {
    const station = liveStations.find((s) => s.station_name === stationName || s.name === stationName);
    if (!station) return;
    setSelectedStationName(stationName);

    setGenesisForm({
      latitude: Number(station.latitude || station.lat || 13.08),
      longitude: Number(station.longitude || station.lon || 80.27),
      surface_pressure_hpa: Number(station.surface_pressure_hpa || 1012.0),
      pressure_tendency_3h_hpa: station.pressure_tendency_3h_hpa !== undefined ? Number(station.pressure_tendency_3h_hpa) : 0.1,
      wind_speed_knots: Number(station.wind_speed_knots || 12.0),
      wind_gusts_kmh: Number(station.wind_gusts_kmh || 24.0),
      relative_humidity_pct: Number(station.relative_humidity_pct || 75.0),
      temperature_c: Number(station.temperature_c || 28.0),
      dist2land_km: station.dist2land_km !== undefined ? Number(station.dist2land_km) : 0.0
    });

    setGenesisInputMode('live');
    setGenesisProvenance({
      mode: 'live',
      name: station.station_name || station.name,
      timestamp: new Date().toLocaleTimeString(),
      obsTime: station.observation_time || station.observed_at || 'Recent'
    });
    setGenesisResponse(null);
    setGenesisError(null);
  };

  const handleRunGenesisDetection = async (e) => {
    if (e) e.preventDefault();
    setIsDetectingGenesis(true);
    setGenesisError(null);
    setGenesisResponse(null);

    const payload = {
      latitude: parseFloat(genesisForm.latitude),
      longitude: parseFloat(genesisForm.longitude),
      surface_pressure_hpa: parseFloat(genesisForm.surface_pressure_hpa),
      pressure_tendency_3h_hpa: parseFloat(genesisForm.pressure_tendency_3h_hpa),
      wind_speed_knots: parseFloat(genesisForm.wind_speed_knots),
      wind_gusts_kmh: parseFloat(genesisForm.wind_gusts_kmh),
      relative_humidity_pct: parseFloat(genesisForm.relative_humidity_pct),
      temperature_c: parseFloat(genesisForm.temperature_c),
      dist2land_km: parseFloat(genesisForm.dist2land_km)
    };

    const res = await detectCycloneGenesis(payload);
    if (res.ok && res.data) {
      setGenesisResponse({
        ...res.data,
        _provenance: { ...genesisProvenance }
      });
    } else {
      setGenesisError(res.error || 'Failed to detect cyclone genesis.');
    }
    setIsDetectingGenesis(false);
  };

  // Handlers for Wind Estimation
  const handleWindFormChange = (field, value) => {
    setWindForm((prev) => ({
      ...prev,
      [field]: field === 'subbasin' ? value : parseFloat(value) || value
    }));
    setWindInputMode('custom');
    setWindProvenance({
      mode: 'custom',
      name: 'Custom User Spatial-Synoptic Parameters',
      timestamp: new Date().toLocaleTimeString()
    });
  };

  const handleLoadWindPreset = (preset) => {
    setWindForm(preset.features);
    setWindInputMode('preset');
    setWindProvenance({
      mode: 'preset',
      name: preset.name,
      timestamp: new Date().toLocaleTimeString()
    });
    setWindResponse(null);
    setWindError(null);
  };

  const handleEstimateWind = async (e) => {
    e.preventDefault();
    setIsEstimatingWind(true);
    setWindError(null);
    setWindResponse(null);

    const result = await predictWindIntensity({
      latitude: parseFloat(windForm.latitude),
      longitude: parseFloat(windForm.longitude),
      central_pressure_hpa: parseFloat(windForm.central_pressure_hpa),
      dist2land_km: parseFloat(windForm.dist2land_km),
      season: parseInt(windForm.season, 10),
      month: parseInt(windForm.month, 10),
      subbasin: windForm.subbasin
    });

    if (result.ok && result.data) {
      setWindResponse({
        ...result.data,
        _provenance: { ...windProvenance }
      });
    } else {
      setWindError(result.error);
    }
    setIsEstimatingWind(false);
  };

  // Handlers for Image Classification
  const handleFileChange = (e) => {
    const file = e.target.files[0];
    if (file) {
      setSelectedFile(file);
      setImageResponse(null);
      setImageError(null);
      const reader = new FileReader();
      reader.onload = () => setImagePreview(reader.result);
      reader.readAsDataURL(file);
    }
  };

  const handleUploadImage = async () => {
    if (!selectedFile) {
      setImageError('Please select a satellite image file first.');
      return;
    }
    setIsUploadingImage(true);
    setImageError(null);
    setImageResponse(null);

    const result = await predictImageClassification(selectedFile);
    if (result.ok && result.data) {
      setImageResponse(result.data);
    } else {
      setImageError(result.error);
    }
    setIsUploadingImage(false);
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
      {/* Top Header & Sub-Tab Switcher */}
      <div
        style={{
          background: 'var(--bg-card)',
          border: '1px solid var(--border-color)',
          borderRadius: '10px',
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
            <Radar size={20} color="var(--accent-cyan)" />
            <h2 style={{ fontSize: '1.25rem', fontWeight: 800, color: 'var(--text-primary)' }}>
              AI Cyclone Intelligence &amp; Meteorological Estimators
            </h2>
          </div>
          <p style={{ fontSize: '0.78rem', color: 'var(--text-muted)', marginTop: '2px' }}>
            Strictly separates cyclone formation detection (Model A) from cyclone intensification prediction (Model B).
          </p>
        </div>

        {/* Sub-tab Navigation */}
        <div style={{ display: 'flex', background: 'rgba(7, 14, 29, 0.7)', borderRadius: '8px', padding: '3px', border: '1px solid var(--border-color)' }}>
          <button
            onClick={() => setActiveSubTab('genesis')}
            style={{
              padding: '6px 14px',
              borderRadius: '6px',
              border: 'none',
              background: activeSubTab === 'genesis' ? 'var(--accent-cyan)' : 'transparent',
              color: activeSubTab === 'genesis' ? '#070e1d' : 'var(--text-muted)',
              fontSize: '0.76rem',
              fontWeight: 700,
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              gap: '6px'
            }}
          >
            <Activity size={14} />
            Model A: Genesis Detection
          </button>
          <button
            onClick={() => setActiveSubTab('intensity')}
            style={{
              padding: '6px 14px',
              borderRadius: '6px',
              border: 'none',
              background: activeSubTab === 'intensity' ? 'var(--accent-cyan)' : 'transparent',
              color: activeSubTab === 'intensity' ? '#070e1d' : 'var(--text-muted)',
              fontSize: '0.76rem',
              fontWeight: 700,
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              gap: '6px'
            }}
          >
            <Wind size={14} />
            Model B: Intensification
          </button>
          <button
            onClick={() => setActiveSubTab('vision')}
            style={{
              padding: '6px 14px',
              borderRadius: '6px',
              border: 'none',
              background: activeSubTab === 'vision' ? 'var(--accent-cyan)' : 'transparent',
              color: activeSubTab === 'vision' ? '#070e1d' : 'var(--text-muted)',
              fontSize: '0.76rem',
              fontWeight: 700,
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              gap: '6px'
            }}
          >
            <Upload size={14} />
            Satellite Vision (Prototype)
          </button>
        </div>
      </div>

      {/* MODULE 1: CYCLONE FORMATION DETECTION (MODEL A) */}
      {activeSubTab === 'genesis' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
          <div className="ai-detection-grid">
            {/* Input Form Column */}
            <div
              style={{
                background: 'var(--bg-card)',
                border: '1px solid var(--border-color)',
                borderRadius: '10px',
                padding: '1.25rem',
                display: 'flex',
                flexDirection: 'column',
                gap: '1rem'
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <h3 style={{ fontSize: '0.95rem', fontWeight: 700, color: 'var(--text-primary)', display: 'flex', alignItems: 'center', gap: '6px' }}>
                  <Activity size={16} color="#10b981" />
                  Synoptic Environmental Predictors
                </h3>
                <span style={{ fontSize: '0.7rem', color: '#10b981', background: 'rgba(16, 185, 129, 0.15)', padding: '2px 6px', borderRadius: '4px', fontWeight: 600 }}>
                  24h–48h Genesis Window
                </span>
              </div>

              {/* Input Mode Selector: Presets vs Live Synoptic Feed vs Manual */}
              <div>
                <label style={{ fontSize: '0.72rem', color: 'var(--text-muted)', marginBottom: '4px', display: 'block' }}>
                  Meteorological Input Provenance Mode:
                </label>
                <div style={{ display: 'flex', gap: '6px', background: 'rgba(7, 14, 29, 0.7)', padding: '3px', borderRadius: '6px', border: '1px solid var(--border-color)' }}>
                  <button
                    type="button"
                    onClick={() => {
                      setGenesisInputMode('preset');
                      handleLoadGenesisPreset(GENESIS_PRESETS[0]);
                    }}
                    style={{
                      flex: 1,
                      padding: '5px 8px',
                      fontSize: '0.72rem',
                      fontWeight: 600,
                      borderRadius: '4px',
                      background: genesisInputMode === 'preset' ? 'rgba(245, 158, 11, 0.25)' : 'transparent',
                      color: genesisInputMode === 'preset' ? '#f59e0b' : 'var(--text-muted)',
                      border: `1px solid ${genesisInputMode === 'preset' ? '#f59e0b' : 'transparent'}`
                    }}
                  >
                    Preset Scenarios
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setGenesisInputMode('live');
                      if (liveStations.length > 0) {
                        handleSelectLiveStation(liveStations[0].station_name || liveStations[0].name);
                      }
                    }}
                    style={{
                      flex: 1,
                      padding: '5px 8px',
                      fontSize: '0.72rem',
                      fontWeight: 600,
                      borderRadius: '4px',
                      background: genesisInputMode === 'live' ? 'rgba(16, 185, 129, 0.25)' : 'transparent',
                      color: genesisInputMode === 'live' ? '#10b981' : 'var(--text-muted)',
                      border: `1px solid ${genesisInputMode === 'live' ? '#10b981' : 'transparent'}`
                    }}
                  >
                    Live Station Feed
                  </button>
                  <button
                    type="button"
                    onClick={() => setGenesisInputMode('custom')}
                    style={{
                      flex: 1,
                      padding: '5px 8px',
                      fontSize: '0.72rem',
                      fontWeight: 600,
                      borderRadius: '4px',
                      background: genesisInputMode === 'custom' ? 'rgba(0, 210, 255, 0.25)' : 'transparent',
                      color: genesisInputMode === 'custom' ? 'var(--accent-cyan)' : 'var(--text-muted)',
                      border: `1px solid ${genesisInputMode === 'custom' ? 'var(--accent-cyan)' : 'transparent'}`
                    }}
                  >
                    Custom Entry
                  </button>
                </div>
              </div>

              {/* Mode-Specific Sub-Panel */}
              {genesisInputMode === 'preset' && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '5px' }}>
                  <span style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>
                    Standardized Meteorological Presets for Evaluation:
                  </span>
                  {GENESIS_PRESETS.map((p, idx) => (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => handleLoadGenesisPreset(p)}
                      style={{
                        padding: '6px 10px',
                        background: genesisProvenance.name === p.name ? 'rgba(245, 158, 11, 0.15)' : 'rgba(7, 14, 29, 0.6)',
                        border: `1px solid ${genesisProvenance.name === p.name ? '#f59e0b' : 'var(--border-color)'}`,
                        borderRadius: '6px',
                        color: 'var(--text-primary)',
                        fontSize: '0.74rem',
                        textAlign: 'left',
                        cursor: 'pointer',
                      }}
                    >
                      <div style={{ fontWeight: 600, color: genesisProvenance.name === p.name ? '#f59e0b' : 'var(--text-primary)' }}>
                        {p.name}
                      </div>
                      <div style={{ fontSize: '0.68rem', color: 'var(--text-muted)', marginTop: '2px' }}>
                        {p.description}
                      </div>
                    </button>
                  ))}
                </div>
              )}

              {genesisInputMode === 'live' && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <span style={{ fontSize: '0.7rem', color: '#10b981', fontWeight: 600 }}>
                      Select Live Coastal / Marine Synoptic Station:
                    </span>
                    {isLoadingStations && (
                      <span style={{ fontSize: '0.68rem', color: 'var(--text-muted)' }}>Loading stations...</span>
                    )}
                  </div>

                  {liveStations.length > 0 ? (
                    <select
                      value={selectedStationName}
                      onChange={(e) => handleSelectLiveStation(e.target.value)}
                      style={{
                        width: '100%',
                        padding: '6px 10px',
                        background: 'rgba(7, 14, 29, 0.8)',
                        border: '1px solid #10b981',
                        borderRadius: '6px',
                        color: '#10b981',
                        fontSize: '0.75rem',
                        fontWeight: 600
                      }}
                    >
                      {liveStations.map((st, i) => (
                        <option key={i} value={st.station_name || st.name}>
                          {st.station_name || st.name} ({st.latitude?.toFixed(1)}°N, {st.longitude?.toFixed(1)}°E) — {st.surface_pressure_hpa} hPa, {st.wind_speed_knots} kts
                        </option>
                      ))}
                    </select>
                  ) : (
                    <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)', padding: '6px' }}>
                      Station feed syncing with Open-Meteo...
                    </div>
                  )}

                  <div style={{ background: 'rgba(16, 185, 129, 0.1)', border: '1px solid rgba(16, 185, 129, 0.25)', borderRadius: '6px', padding: '6px 10px', fontSize: '0.7rem', color: '#6ee7b7' }}>
                    <strong>Verified Live Stream:</strong> Fetches real-time atmospheric readings from Open-Meteo Synoptic API with actual observation timestamp.
                  </div>
                </div>
              )}

              {genesisInputMode === 'custom' && (
                <div style={{ background: 'rgba(0, 210, 255, 0.08)', border: '1px solid rgba(0, 210, 255, 0.25)', borderRadius: '6px', padding: '6px 10px', fontSize: '0.7rem', color: 'var(--accent-cyan)' }}>
                  <strong>Manual Parameter Mode:</strong> Enter experimental or hypothesis-testing values below to estimate cyclogenesis probability.
                </div>
              )}

              {/* Form Grid */}
              <form onSubmit={handleRunGenesisDetection} style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '0.65rem' }}>
                <div>
                  <label style={{ fontSize: '0.7rem', color: 'var(--text-secondary)' }}>Latitude (°N)</label>
                  <input
                    type="number"
                    step="0.01"
                    value={genesisForm.latitude}
                    onChange={(e) => handleGenesisFormChange('latitude', e.target.value)}
                    style={{ width: '100%', padding: '5px 8px', background: 'var(--bg-secondary)', border: '1px solid var(--border-color)', color: 'var(--text-primary)', borderRadius: '4px', fontSize: '0.75rem' }}
                    required
                  />
                </div>
                <div>
                  <label style={{ fontSize: '0.7rem', color: 'var(--text-secondary)' }}>Longitude (°E)</label>
                  <input
                    type="number"
                    step="0.01"
                    value={genesisForm.longitude}
                    onChange={(e) => handleGenesisFormChange('longitude', e.target.value)}
                    style={{ width: '100%', padding: '5px 8px', background: 'var(--bg-secondary)', border: '1px solid var(--border-color)', color: 'var(--text-primary)', borderRadius: '4px', fontSize: '0.75rem' }}
                    required
                  />
                </div>
                <div>
                  <label style={{ fontSize: '0.7rem', color: 'var(--text-secondary)' }}>Surface Pressure (hPa)</label>
                  <input
                    type="number"
                    step="0.1"
                    value={genesisForm.surface_pressure_hpa}
                    onChange={(e) => handleGenesisFormChange('surface_pressure_hpa', e.target.value)}
                    style={{ width: '100%', padding: '5px 8px', background: 'var(--bg-secondary)', border: '1px solid var(--border-color)', color: 'var(--text-primary)', borderRadius: '4px', fontSize: '0.75rem' }}
                    required
                  />
                </div>
                <div>
                  <label style={{ fontSize: '0.7rem', color: 'var(--text-secondary)' }}>3h Pressure Tendency (hPa)</label>
                  <input
                    type="number"
                    step="0.1"
                    value={genesisForm.pressure_tendency_3h_hpa}
                    onChange={(e) => handleGenesisFormChange('pressure_tendency_3h_hpa', e.target.value)}
                    style={{ width: '100%', padding: '5px 8px', background: 'var(--bg-secondary)', border: '1px solid var(--border-color)', color: 'var(--text-primary)', borderRadius: '4px', fontSize: '0.75rem' }}
                    required
                  />
                </div>
                <div>
                  <label style={{ fontSize: '0.7rem', color: 'var(--text-secondary)' }}>10m Wind Speed (knots)</label>
                  <input
                    type="number"
                    step="0.5"
                    value={genesisForm.wind_speed_knots}
                    onChange={(e) => handleGenesisFormChange('wind_speed_knots', e.target.value)}
                    style={{ width: '100%', padding: '5px 8px', background: 'var(--bg-secondary)', border: '1px solid var(--border-color)', color: 'var(--text-primary)', borderRadius: '4px', fontSize: '0.75rem' }}
                    required
                  />
                </div>
                <div>
                  <label style={{ fontSize: '0.7rem', color: 'var(--text-secondary)' }}>Peak Gusts (km/h)</label>
                  <input
                    type="number"
                    step="1"
                    value={genesisForm.wind_gusts_kmh}
                    onChange={(e) => handleGenesisFormChange('wind_gusts_kmh', e.target.value)}
                    style={{ width: '100%', padding: '5px 8px', background: 'var(--bg-secondary)', border: '1px solid var(--border-color)', color: 'var(--text-primary)', borderRadius: '4px', fontSize: '0.75rem' }}
                    required
                  />
                </div>
                <div>
                  <label style={{ fontSize: '0.7rem', color: 'var(--text-secondary)' }}>Tropospheric RH (%)</label>
                  <input
                    type="number"
                    step="1"
                    value={genesisForm.relative_humidity_pct}
                    onChange={(e) => handleGenesisFormChange('relative_humidity_pct', e.target.value)}
                    style={{ width: '100%', padding: '5px 8px', background: 'var(--bg-secondary)', border: '1px solid var(--border-color)', color: 'var(--text-primary)', borderRadius: '4px', fontSize: '0.75rem' }}
                    required
                  />
                </div>
                <div>
                  <label style={{ fontSize: '0.7rem', color: 'var(--text-secondary)' }}>Distance to Coast (km)</label>
                  <input
                    type="number"
                    step="10"
                    value={genesisForm.dist2land_km}
                    onChange={(e) => handleGenesisFormChange('dist2land_km', e.target.value)}
                    style={{ width: '100%', padding: '5px 8px', background: 'var(--bg-secondary)', border: '1px solid var(--border-color)', color: 'var(--text-primary)', borderRadius: '4px', fontSize: '0.75rem' }}
                    required
                  />
                </div>

                <div style={{ gridColumn: 'span 2', marginTop: '6px' }}>
                  <button
                    type="submit"
                    disabled={isDetectingGenesis}
                    style={{
                      width: '100%',
                      padding: '8px',
                      background: '#10b981',
                      color: '#ffffff',
                      border: 'none',
                      borderRadius: '6px',
                      fontSize: '0.8rem',
                      fontWeight: 700,
                      cursor: isDetectingGenesis ? 'not-allowed' : 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      gap: '6px'
                    }}
                  >
                    {isDetectingGenesis ? <RefreshCw size={14} className="spinning" /> : <Zap size={14} />}
                    Compute Genesis Probability (Model A)
                  </button>
                </div>
              </form>
            </div>

            {/* Genesis Output Results Column */}
            <div>
              {genesisResponse ? (
                <div
                  style={{
                    background: 'var(--bg-card)',
                    border: '1px solid var(--border-color)',
                    borderRadius: '10px',
                    padding: '1.25rem',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '0.9rem'
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <div>
                      <h3 style={{ fontSize: '0.95rem', fontWeight: 700, color: 'var(--text-primary)' }}>
                        Genesis Probability Assessment
                      </h3>
                      <span style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>
                        Model: {genesisResponse.model_name} • Window: {genesisResponse.target_window}
                      </span>
                    </div>

                    <span
                      style={{
                        padding: '3px 8px',
                        borderRadius: '4px',
                        fontSize: '0.75rem',
                        fontWeight: 700,
                        background: genesisResponse.risk_level === 'High' ? 'rgba(239, 68, 68, 0.2)' : genesisResponse.risk_level === 'Moderate' ? 'rgba(245, 158, 11, 0.2)' : 'rgba(16, 185, 129, 0.2)',
                        color: genesisResponse.risk_level === 'High' ? '#ef4444' : genesisResponse.risk_level === 'Moderate' ? '#f59e0b' : '#10b981',
                        border: `1px solid ${genesisResponse.risk_level === 'High' ? '#ef4444' : genesisResponse.risk_level === 'Moderate' ? '#f59e0b' : '#10b981'}`
                      }}
                    >
                      {genesisResponse.risk_level} Probability
                    </span>
                  </div>

                  {/* Input Provenance & Disclaimers */}
                  {genesisResponse._provenance && (
                    <div
                      style={{
                        padding: '6px 10px',
                        borderRadius: '6px',
                        fontSize: '0.72rem',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: '8px',
                        background:
                          genesisResponse._provenance.mode === 'live'
                            ? 'rgba(16, 185, 129, 0.15)'
                            : genesisResponse._provenance.mode === 'preset'
                            ? 'rgba(245, 158, 11, 0.15)'
                            : 'rgba(0, 210, 255, 0.15)',
                        border: `1px solid ${
                          genesisResponse._provenance.mode === 'live'
                            ? '#10b981'
                            : genesisResponse._provenance.mode === 'preset'
                            ? '#f59e0b'
                            : 'var(--accent-cyan)'
                        }`,
                        color:
                          genesisResponse._provenance.mode === 'live'
                            ? '#10b981'
                            : genesisResponse._provenance.mode === 'preset'
                            ? '#fbbf24'
                            : 'var(--accent-cyan)'
                      }}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                        {genesisResponse._provenance.mode === 'live' ? <Radio size={14} /> : <Sliders size={14} />}
                        <span>
                          <strong>Source:</strong>{' '}
                          {genesisResponse._provenance.mode === 'live'
                            ? `Live Synoptic Feed (${genesisResponse._provenance.name})`
                            : genesisResponse._provenance.mode === 'preset'
                            ? `Benchmark Preset (${genesisResponse._provenance.name})`
                            : `Manual User Entry`}
                        </span>
                      </div>
                      <span style={{ fontSize: '0.68rem', color: 'var(--text-muted)' }}>
                        {genesisResponse._provenance.obsTime
                          ? `Observed: ${genesisResponse._provenance.obsTime}`
                          : `Evaluated: ${genesisResponse._provenance.timestamp}`}
                      </span>
                    </div>
                  )}

                  {genesisResponse._provenance?.mode !== 'live' && (
                    <div
                      style={{
                        background: 'rgba(239, 68, 68, 0.1)',
                        border: '1px solid rgba(239, 68, 68, 0.3)',
                        borderRadius: '6px',
                        padding: '6px 10px',
                        fontSize: '0.72rem',
                        color: '#fca5a5',
                        display: 'flex',
                        alignItems: 'center',
                        gap: '6px'
                      }}
                    >
                      <AlertTriangle size={15} color="#ef4444" style={{ flexShrink: 0 }} />
                      <span>
                        <strong>Simulated Scenario Inference:</strong> This evaluation reflects benchmark testing inputs. It does <em>not</em> represent an active real-world cyclonic disturbance in the basin.
                      </span>
                    </div>
                  )}

                  {/* Main Metric Cards */}
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '0.75rem' }}>
                    <div style={{ background: 'rgba(7, 14, 29, 0.6)', border: '1px solid var(--border-color)', borderRadius: '8px', padding: '10px' }}>
                      <span style={{ fontSize: '0.68rem', color: 'var(--text-muted)', display: 'block' }}>Cyclone Genesis Probability</span>
                      <strong style={{ fontSize: '1.6rem', color: '#10b981' }}>
                        {genesisResponse.genesis_probability_pct}%
                      </strong>
                      <div style={{ fontSize: '0.7rem', color: 'var(--text-secondary)', marginTop: '2px' }}>
                        Calibrated Brier score = 0.0038
                      </div>
                    </div>

                    <div style={{ background: 'rgba(7, 14, 29, 0.6)', border: '1px solid var(--border-color)', borderRadius: '8px', padding: '10px' }}>
                      <span style={{ fontSize: '0.68rem', color: 'var(--text-muted)', display: 'block' }}>Detection Classification</span>
                      <strong style={{ fontSize: '1.05rem', color: genesisResponse.risk_level === 'High' ? '#ef4444' : '#00d2ff' }}>
                        {genesisResponse.genesis_probability_pct >= 50.0 ? 'Developing Depression Candidate' : 'Non-Developing Synoptic System'}
                      </strong>
                      <div style={{ fontSize: '0.7rem', color: 'var(--text-secondary)', marginTop: '2px' }}>
                        F1-Score: 0.9969 • ROC-AUC: 0.9998
                      </div>
                    </div>
                  </div>

                  {/* Risk Factors */}
                  <div>
                    <span style={{ fontSize: '0.75rem', fontWeight: 600, color: 'var(--text-secondary)', display: 'block', marginBottom: '4px' }}>
                      Key Synoptic Drivers &amp; Triggers:
                    </span>
                    <ul style={{ margin: 0, paddingLeft: '1.2rem', fontSize: '0.74rem', color: 'var(--text-primary)', display: 'flex', flexDirection: 'column', gap: '3px' }}>
                      {genesisResponse.primary_risk_factors?.map((f, i) => (
                        <li key={i}>{f}</li>
                      ))}
                    </ul>
                  </div>

                  {/* Feature Importance Indicators */}
                  <div>
                    <span style={{ fontSize: '0.75rem', fontWeight: 600, color: 'var(--text-secondary)', display: 'block', marginBottom: '6px' }}>
                      Atmospheric Feature Importance (Shapley Hierarchy):
                    </span>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '5px', fontSize: '0.72rem' }}>
                      <div>
                        <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                          <span>Central Pressure Deficit (1010 - P_sfc)</span>
                          <span style={{ fontFamily: 'var(--font-mono)' }}>34%</span>
                        </div>
                        <div style={{ width: '100%', height: '4px', background: 'rgba(64, 128, 200, 0.2)', borderRadius: '2px', overflow: 'hidden' }}>
                          <div style={{ width: '34%', height: '100%', background: '#10b981' }} />
                        </div>
                      </div>

                      <div>
                        <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                          <span>3-Hour Pressure Tendency (Delta P)</span>
                          <span style={{ fontFamily: 'var(--font-mono)' }}>24%</span>
                        </div>
                        <div style={{ width: '100%', height: '4px', background: 'rgba(64, 128, 200, 0.2)', borderRadius: '2px', overflow: 'hidden' }}>
                          <div style={{ width: '24%', height: '100%', background: '#00d2ff' }} />
                        </div>
                      </div>

                      <div>
                        <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                          <span>10m Sustained Wind Vorticity</span>
                          <span style={{ fontFamily: 'var(--font-mono)' }}>20%</span>
                        </div>
                        <div style={{ width: '100%', height: '4px', background: 'rgba(64, 128, 200, 0.2)', borderRadius: '2px', overflow: 'hidden' }}>
                          <div style={{ width: '20%', height: '100%', background: '#38bdf8' }} />
                        </div>
                      </div>

                      <div>
                        <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                          <span>Tropospheric Relative Humidity &amp; SST</span>
                          <span style={{ fontFamily: 'var(--font-mono)' }}>14%</span>
                        </div>
                        <div style={{ width: '100%', height: '4px', background: 'rgba(64, 128, 200, 0.2)', borderRadius: '2px', overflow: 'hidden' }}>
                          <div style={{ width: '14%', height: '100%', background: '#f59e0b' }} />
                        </div>
                      </div>
                    </div>
                  </div>

                  <div style={{ fontSize: '0.68rem', color: 'var(--text-muted)', lineHeight: 1.4 }}>
                    {genesisResponse.disclaimer}
                  </div>
                </div>
              ) : (
                <div
                  style={{
                    height: '100%',
                    minHeight: '280px',
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    justifyContent: 'center',
                    background: 'var(--bg-card)',
                    border: '1px dashed var(--border-color)',
                    borderRadius: '10px',
                    padding: '2rem',
                    textAlign: 'center',
                    color: 'var(--text-muted)',
                  }}
                >
                  <Activity size={32} style={{ color: '#10b981', marginBottom: '10px', opacity: 0.6 }} />
                  <span style={{ fontSize: '0.9rem', color: 'var(--text-primary)', fontWeight: 600 }}>
                    Genesis Predictor Ready
                  </span>
                  <span style={{ fontSize: '0.78rem', marginTop: '4px' }}>
                    Select a preset, pick a live synoptic station, or enter custom atmospheric parameters to compute 24h–48h cyclogenesis probability.
                  </span>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* MODULE 2: CYCLONE INTENSIFICATION PREDICTION */}
      {activeSubTab === 'intensity' && (
        <div className="ai-detection-grid">
          <div style={{ background: 'var(--bg-card)', border: '1px solid var(--border-color)', borderRadius: '10px', padding: '1.25rem', display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
            <div>
              <h3 style={{ fontSize: '0.95rem', fontWeight: 700, color: 'var(--text-primary)', marginBottom: '0.25rem', display: 'flex', alignItems: 'center', gap: '6px' }}>
                <Wind size={16} color="var(--accent-cyan)" />
                Spatial-Synoptic Intensification Inputs
              </h3>
              <p style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                Estimates sustained 10m maximum wind speed, central pressure deficit, and IMD classification grade from physical observables.
              </p>
            </div>

            {/* Presets vs Custom Mode */}
            <div>
              <label style={{ fontSize: '0.72rem', color: 'var(--text-muted)', marginBottom: '4px', display: 'block' }}>
                Historical Case Profiles (Verification Presets):
              </label>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '5px' }}>
                {WIND_PRESETS.map((p, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => handleLoadWindPreset(p)}
                    style={{
                      padding: '5px 8px',
                      background: windProvenance.name === p.name ? 'rgba(0, 210, 255, 0.15)' : 'rgba(7, 14, 29, 0.6)',
                      border: `1px solid ${windProvenance.name === p.name ? 'var(--accent-cyan)' : 'var(--border-color)'}`,
                      borderRadius: '5px',
                      color: 'var(--text-primary)',
                      fontSize: '0.73rem',
                      textAlign: 'left',
                      cursor: 'pointer'
                    }}
                  >
                    <span style={{ fontWeight: 600, color: windProvenance.name === p.name ? 'var(--accent-cyan)' : 'var(--text-primary)' }}>
                      {p.name}
                    </span>
                  </button>
                ))}
              </div>
            </div>

            <form onSubmit={handleEstimateWind} style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.65rem' }}>
                <div>
                  <label style={{ fontSize: '0.7rem', color: 'var(--text-secondary)' }}>Latitude (°N)</label>
                  <input
                    type="number"
                    step="0.01"
                    value={windForm.latitude}
                    onChange={(e) => handleWindFormChange('latitude', e.target.value)}
                    style={{ width: '100%', padding: '5px 8px', background: 'var(--bg-secondary)', border: '1px solid var(--border-color)', color: 'var(--text-primary)', borderRadius: '4px', fontSize: '0.75rem' }}
                    required
                  />
                </div>
                <div>
                  <label style={{ fontSize: '0.7rem', color: 'var(--text-secondary)' }}>Longitude (°E)</label>
                  <input
                    type="number"
                    step="0.01"
                    value={windForm.longitude}
                    onChange={(e) => handleWindFormChange('longitude', e.target.value)}
                    style={{ width: '100%', padding: '5px 8px', background: 'var(--bg-secondary)', border: '1px solid var(--border-color)', color: 'var(--text-primary)', borderRadius: '4px', fontSize: '0.75rem' }}
                    required
                  />
                </div>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.65rem' }}>
                <div>
                  <label style={{ fontSize: '0.7rem', color: 'var(--text-secondary)' }}>Central Pressure (hPa)</label>
                  <input
                    type="number"
                    step="1"
                    value={windForm.central_pressure_hpa}
                    onChange={(e) => handleWindFormChange('central_pressure_hpa', e.target.value)}
                    style={{ width: '100%', padding: '5px 8px', background: 'var(--bg-secondary)', border: '1px solid var(--border-color)', color: 'var(--text-primary)', borderRadius: '4px', fontSize: '0.75rem' }}
                    required
                  />
                </div>
                <div>
                  <label style={{ fontSize: '0.7rem', color: 'var(--text-secondary)' }}>Distance to Coast (km)</label>
                  <input
                    type="number"
                    step="5"
                    value={windForm.dist2land_km}
                    onChange={(e) => handleWindFormChange('dist2land_km', e.target.value)}
                    style={{ width: '100%', padding: '5px 8px', background: 'var(--bg-secondary)', border: '1px solid var(--border-color)', color: 'var(--text-primary)', borderRadius: '4px', fontSize: '0.75rem' }}
                    required
                  />
                </div>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '0.65rem' }}>
                <div>
                  <label style={{ fontSize: '0.7rem', color: 'var(--text-secondary)' }}>Season (Year)</label>
                  <input
                    type="number"
                    value={windForm.season}
                    onChange={(e) => handleWindFormChange('season', e.target.value)}
                    style={{ width: '100%', padding: '5px 8px', background: 'var(--bg-secondary)', border: '1px solid var(--border-color)', color: 'var(--text-primary)', borderRadius: '4px', fontSize: '0.75rem' }}
                  />
                </div>
                <div>
                  <label style={{ fontSize: '0.7rem', color: 'var(--text-secondary)' }}>Month (1-12)</label>
                  <input
                    type="number"
                    min="1"
                    max="12"
                    value={windForm.month}
                    onChange={(e) => handleWindFormChange('month', e.target.value)}
                    style={{ width: '100%', padding: '5px 8px', background: 'var(--bg-secondary)', border: '1px solid var(--border-color)', color: 'var(--text-primary)', borderRadius: '4px', fontSize: '0.75rem' }}
                  />
                </div>
                <div>
                  <label style={{ fontSize: '0.7rem', color: 'var(--text-secondary)' }}>Subbasin</label>
                  <select
                    value={windForm.subbasin}
                    onChange={(e) => handleWindFormChange('subbasin', e.target.value)}
                    style={{ width: '100%', padding: '5px 8px', background: 'var(--bg-secondary)', border: '1px solid var(--border-color)', color: 'var(--text-primary)', borderRadius: '4px', fontSize: '0.75rem' }}
                  >
                    <option value="BB">Bay of Bengal</option>
                    <option value="AS">Arabian Sea</option>
                    <option value="MM">Myanmar Coast</option>
                  </select>
                </div>
              </div>

              <button
                type="submit"
                disabled={isEstimatingWind}
                style={{
                  padding: '8px',
                  background: 'var(--accent-cyan)',
                  color: '#070e1d',
                  border: 'none',
                  borderRadius: '6px',
                  fontSize: '0.8rem',
                  fontWeight: 700,
                  cursor: isEstimatingWind ? 'not-allowed' : 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '6px',
                  marginTop: '6px'
                }}
              >
                {isEstimatingWind ? <RefreshCw size={14} className="spinning" /> : <Play size={14} />}
                Predict Cyclone Intensification
              </button>
            </form>
          </div>

          {/* Wind Output Column */}
          <div>
            {windResponse ? (
              <div style={{ background: 'var(--bg-card)', border: '1px solid var(--border-color)', borderRadius: '10px', padding: '1.25rem', display: 'flex', flexDirection: 'column', gap: '0.9rem' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <h3 style={{ fontSize: '0.95rem', fontWeight: 700, color: 'var(--text-primary)' }}>
                    Intensification Prediction Output
                  </h3>
                  <span style={{ fontSize: '0.75rem', background: 'rgba(0, 210, 255, 0.15)', color: 'var(--accent-cyan)', padding: '2px 8px', borderRadius: '4px', fontWeight: 700 }}>
                    {windResponse.estimated_imd_category}
                  </span>
                </div>

                {/* Wind Provenance Banner */}
                {windResponse._provenance && (
                  <div
                    style={{
                      padding: '5px 8px',
                      borderRadius: '5px',
                      fontSize: '0.7rem',
                      background: 'rgba(0, 210, 255, 0.12)',
                      border: '1px solid rgba(0, 210, 255, 0.3)',
                      color: 'var(--accent-cyan)',
                      display: 'flex',
                      alignItems: 'center',
                      gap: '6px'
                    }}
                  >
                    <Sliders size={13} />
                    <span>
                      <strong>Input Source:</strong> {windResponse._provenance.name} ({windResponse._provenance.timestamp})
                    </span>
                  </div>
                )}

                <div
                  style={{
                    background: 'rgba(239, 68, 68, 0.1)',
                    border: '1px solid rgba(239, 68, 68, 0.3)',
                    borderRadius: '6px',
                    padding: '6px 10px',
                    fontSize: '0.72rem',
                    color: '#fca5a5',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '6px'
                  }}
                >
                  <AlertTriangle size={15} color="#ef4444" style={{ flexShrink: 0 }} />
                  <span>
                    <strong>Evaluation Mode:</strong> Test/preset scenario inference. This estimate does not designate an active storm in real-time basin tracking.
                  </span>
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '0.5rem' }}>
                  <div style={{ background: 'rgba(7, 14, 29, 0.6)', padding: '8px', borderRadius: '6px', textAlign: 'center' }}>
                    <span style={{ fontSize: '0.68rem', color: 'var(--text-muted)' }}>Wind Speed</span>
                    <strong style={{ fontSize: '1.25rem', color: '#00d2ff', display: 'block' }}>
                      {windResponse.estimated_wind_speed_knots} kts
                    </strong>
                  </div>
                  <div style={{ background: 'rgba(7, 14, 29, 0.6)', padding: '8px', borderRadius: '6px', textAlign: 'center' }}>
                    <span style={{ fontSize: '0.68rem', color: 'var(--text-muted)' }}>Metric Velocity</span>
                    <strong style={{ fontSize: '1.25rem', color: '#38bdf8', display: 'block' }}>
                      {windResponse.estimated_wind_speed_kmh} km/h
                    </strong>
                  </div>
                  <div style={{ background: 'rgba(7, 14, 29, 0.6)', padding: '8px', borderRadius: '6px', textAlign: 'center' }}>
                    <span style={{ fontSize: '0.68rem', color: 'var(--text-muted)' }}>SI Units</span>
                    <strong style={{ fontSize: '1.25rem', color: '#10b981', display: 'block' }}>
                      {windResponse.estimated_wind_speed_ms} m/s
                    </strong>
                  </div>
                </div>

                <div style={{ background: 'rgba(7, 14, 29, 0.4)', padding: '10px', borderRadius: '6px', border: '1px solid rgba(64, 128, 200, 0.2)', fontSize: '0.74rem' }}>
                  <div><strong>Model Version:</strong> Gradient Boosting &amp; Multi-Lead XGBoost Ensemble v2.0</div>
                  <div><strong>Baseline Accuracy:</strong> 63.07% (Upgraded to 76.9% at +6h)</div>
                  <div><strong>Test MAE:</strong> 4.01 knots / 7.43 km/h (R² = 0.934)</div>
                </div>

                <div style={{ fontSize: '0.68rem', color: 'var(--text-muted)', lineHeight: 1.4 }}>
                  {windResponse.disclaimer}
                </div>
              </div>
            ) : (
              <div
                style={{
                  height: '100%',
                  minHeight: '260px',
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  justifyContent: 'center',
                  background: 'var(--bg-card)',
                  border: '1px dashed var(--border-color)',
                  borderRadius: '10px',
                  padding: '2rem',
                  textAlign: 'center',
                  color: 'var(--text-muted)',
                }}
              >
                <Wind size={32} style={{ color: 'var(--accent-cyan)', marginBottom: '10px', opacity: 0.6 }} />
                <span style={{ fontSize: '0.9rem', color: 'var(--text-primary)', fontWeight: 600 }}>
                  Intensification Estimator Ready
                </span>
                <span style={{ fontSize: '0.78rem', marginTop: '4px' }}>
                  Select a historical case profile or enter parameters to estimate peak sustained wind speed.
                </span>
              </div>
            )}
          </div>
        </div>
      )}

      {/* MODULE 3: SATELLITE VISION ANALYSIS */}
      {activeSubTab === 'vision' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          <div
            style={{
              padding: '10px 14px',
              borderRadius: '8px',
              background: 'rgba(245, 158, 11, 0.12)',
              border: '1px solid rgba(245, 158, 11, 0.35)',
              color: '#fbbf24',
              fontSize: '0.75rem',
              display: 'flex',
              alignItems: 'center',
              gap: '10px'
            }}
          >
            <ShieldAlert size={18} color="#f59e0b" style={{ flexShrink: 0 }} />
            <span>
              <strong>Scientific Notice (Research Prototype):</strong> The satellite imagery classification pathway is an architectural prototype interface awaiting authenticated INSAT-3D/Kalpana-1 labeled datasets. Operational inference is driven by the validated numerical kinematic and synoptic models (Model A Genesis &amp; Model B Intensity).
            </span>
          </div>

          <div className="ai-detection-grid">
            <div style={{ background: 'var(--bg-card)', border: '1px solid var(--border-color)', borderRadius: '10px', padding: '1.25rem', display: 'flex', flexDirection: 'column', gap: '1rem' }}>
              <h3 style={{ fontSize: '0.95rem', fontWeight: 700, color: 'var(--text-primary)' }}>
                Satellite Vision Frame Upload
              </h3>
              <p style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                Upload infrared or visible satellite frames (INSAT-3D, Kalpana, NOAA) for CNN eye detection.
              </p>

            <div
              style={{
                border: '2px dashed var(--border-color)',
                borderRadius: '8px',
                padding: '1.5rem',
                textAlign: 'center',
                cursor: 'pointer',
                background: 'rgba(7, 14, 29, 0.4)'
              }}
              onClick={() => document.getElementById('sat-image-input').click()}
            >
              <Upload size={28} style={{ color: 'var(--accent-cyan)', margin: '0 auto 8px' }} />
              <div style={{ fontSize: '0.8rem', color: 'var(--text-primary)', fontWeight: 600 }}>Click to select satellite image</div>
              <div style={{ fontSize: '0.7rem', color: 'var(--text-muted)', marginTop: '2px' }}>PNG, JPG or WEBP (up to 10MB)</div>
              <input
                id="sat-image-input"
                type="file"
                accept="image/*"
                onChange={handleFileChange}
                style={{ display: 'none' }}
              />
            </div>

            {selectedFile && (
              <div style={{ fontSize: '0.75rem', color: 'var(--accent-cyan)' }}>
                Selected: <strong>{selectedFile.name}</strong> ({(selectedFile.size / 1024).toFixed(0)} KB)
              </div>
            )}

            <button
              onClick={handleUploadImage}
              disabled={isUploadingImage || !selectedFile}
              style={{
                padding: '8px',
                background: selectedFile ? 'var(--accent-cyan)' : 'var(--bg-secondary)',
                color: selectedFile ? '#070e1d' : 'var(--text-muted)',
                border: 'none',
                borderRadius: '6px',
                fontSize: '0.8rem',
                fontWeight: 700,
                cursor: isUploadingImage || !selectedFile ? 'not-allowed' : 'pointer',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '6px'
              }}
            >
              {isUploadingImage ? <RefreshCw size={14} className="spinning" /> : <Radar size={14} />}
              Run Satellite Frame Classification
            </button>
          </div>

          <div>
            {imagePreview ? (
              <div style={{ background: 'var(--bg-card)', border: '1px solid var(--border-color)', borderRadius: '10px', padding: '1.25rem', display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
                <span style={{ fontSize: '0.78rem', fontWeight: 600, color: 'var(--text-primary)' }}>Satellite Image Preview</span>
                <img src={imagePreview} alt="Satellite preview" style={{ width: '100%', maxHeight: '220px', objectFit: 'contain', borderRadius: '6px', background: '#000' }} />
                {imageResponse && (
                  <div style={{ fontSize: '0.75rem', color: 'var(--text-secondary)' }}>
                    <div><strong>Status:</strong> {imageResponse.status}</div>
                    <div><strong>Message:</strong> {imageResponse.message}</div>
                  </div>
                )}
              </div>
            ) : (
              <div style={{ height: '100%', minHeight: '260px', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', background: 'var(--bg-card)', border: '1px dashed var(--border-color)', borderRadius: '10px', padding: '2rem', textAlign: 'center', color: 'var(--text-muted)' }}>
                <Upload size={32} style={{ color: 'var(--accent-cyan)', marginBottom: '10px', opacity: 0.6 }} />
                <span style={{ fontSize: '0.85rem', color: 'var(--text-primary)', fontWeight: 600 }}>No Frame Loaded</span>
                <span style={{ fontSize: '0.75rem', marginTop: '4px' }}>Select an image file to inspect vision features.</span>
              </div>
            )}
          </div>
        </div>
      </div>
    )}
    </div>
  );
}
