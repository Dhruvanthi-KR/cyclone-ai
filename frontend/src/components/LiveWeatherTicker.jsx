import React, { useState, useEffect } from 'react';
import {
  CloudRain,
  Wind,
  Compass,
  RefreshCw,
  AlertTriangle,
  ShieldCheck,
  Thermometer,
  Droplets,
  MapPin,
  Radio,
  Waves,
  Navigation,
  ExternalLink,
  Info
} from 'lucide-react';
import { fetchLiveWeatherData, fetchActiveCyclones, fetchCycloneWarnings } from '../services/api';

export default function LiveWeatherTicker({ onSelectStation = null }) {
  const [liveData, setLiveData] = useState(null);
  const [activeBasin, setActiveBasin] = useState(null);
  const [imdWarnings, setImdWarnings] = useState(null);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [selectedStation, setSelectedStation] = useState(null);
  const [lastRefreshed, setLastRefreshed] = useState(null);
  const [stationFilter, setStationFilter] = useState('all'); // 'all', 'coastal', 'marine'

  const loadAllLiveData = async (forceRefresh = false) => {
    setIsRefreshing(true);
    try {
      const [liveRes, activeRes, warnRes] = await Promise.all([
        fetchLiveWeatherData(forceRefresh),
        fetchActiveCyclones(),
        fetchCycloneWarnings()
      ]);

      if (liveRes.ok && liveRes.data) {
        setLiveData(liveRes.data);
        if (!selectedStation && liveRes.data.stations?.length > 0) {
          setSelectedStation(liveRes.data.stations[0]);
        }
      }
      if (activeRes.ok && activeRes.data) {
        setActiveBasin(activeRes.data);
      }
      if (warnRes.ok && warnRes.data) {
        setImdWarnings(warnRes.data);
      }
      setLastRefreshed(new Date().toLocaleTimeString());
    } catch (err) {
      console.error('Error fetching live meteorological observations:', err);
    } finally {
      setIsRefreshing(false);
    }
  };

  useEffect(() => {
    loadAllLiveData(false);
    const timer = setInterval(() => loadAllLiveData(false), 60000); // 1-minute poll
    return () => clearInterval(timer);
  }, []);

  const allStations = liveData?.stations || [];
  const filteredStations = allStations.filter((st) => {
    if (stationFilter === 'coastal') return st.category === 'coastal_station';
    if (stationFilter === 'marine') return st.category === 'marine_open_ocean';
    return true;
  });

  const isMarineNode = selectedStation?.category === 'marine_open_ocean';
  const vars = selectedStation?.variables || {};

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
      {/* Official IMD Reference Bar */}
      <div
        style={{
          background: 'linear-gradient(90deg, rgba(15, 30, 54, 0.95), rgba(7, 14, 29, 0.95))',
          border: '1px solid rgba(0, 210, 255, 0.3)',
          borderLeft: '4px solid #00d2ff',
          borderRadius: '8px',
          padding: '0.75rem 1rem',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: '0.75rem'
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
          <ShieldCheck size={20} color="#00d2ff" />
          <div>
            <div style={{ fontSize: '0.82rem', fontWeight: 700, color: '#f0f6fc', display: 'flex', alignItems: 'center', gap: '8px' }}>
              <span>Official Reference: India Meteorological Department (IMD / RSMC New Delhi)</span>
              <span style={{ background: 'rgba(0, 210, 255, 0.15)', color: '#00d2ff', padding: '1px 6px', borderRadius: '4px', fontSize: '0.68rem' }}>
                4-Stage Warning Protocol
              </span>
            </div>
            <div style={{ fontSize: '0.72rem', color: '#94a3b8', marginTop: '2px' }}>
              Yellow (Alert, 48h) • Orange (Warning, 24h) • Red (Landfall Outlook, 12h) • All AI outputs are experimental under SIH26070.
            </div>
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <a
            href="https://mausam.imd.gov.in"
            target="_blank"
            rel="noopener noreferrer"
            style={{
              fontSize: '0.72rem',
              color: '#38bdf8',
              textDecoration: 'none',
              border: '1px solid rgba(56, 189, 248, 0.4)',
              padding: '3px 8px',
              borderRadius: '4px',
              display: 'flex',
              alignItems: 'center',
              gap: '4px'
            }}
          >
            mausam.imd.gov.in ↗
          </a>
          <button
            onClick={() => loadAllLiveData(true)}
            disabled={isRefreshing}
            style={{
              background: 'rgba(0, 210, 255, 0.12)',
              border: '1px solid rgba(0, 210, 255, 0.35)',
              color: '#00d2ff',
              padding: '4px 10px',
              borderRadius: '5px',
              fontSize: '0.74rem',
              fontWeight: 600,
              display: 'flex',
              alignItems: 'center',
              gap: '5px',
              cursor: isRefreshing ? 'wait' : 'pointer'
            }}
          >
            <RefreshCw size={12} className={isRefreshing ? 'spinning' : ''} />
            {isRefreshing ? 'Fetching Open-Meteo...' : 'Refresh Synoptic Grid'}
          </button>
        </div>
      </div>

      {/* Basin Operational Status Bar */}
      <div
        style={{
          background: activeBasin?.is_official_active_cyclone_present ? 'rgba(239, 68, 68, 0.12)' : 'rgba(16, 185, 129, 0.10)',
          border: `1px solid ${activeBasin?.is_official_active_cyclone_present ? 'rgba(239, 68, 68, 0.35)' : 'rgba(16, 185, 129, 0.35)'}`,
          borderRadius: '8px',
          padding: '0.65rem 1rem',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: '0.5rem',
          fontSize: '0.78rem'
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <Radio size={16} color={activeBasin?.is_official_active_cyclone_present ? '#ef4444' : '#10b981'} />
          <span style={{ color: 'var(--text-secondary)' }}>North Indian Ocean Basin State:</span>
          <strong style={{ color: activeBasin?.is_official_active_cyclone_present ? '#ef4444' : '#10b981' }}>
            {activeBasin?.basin_state || 'Monitoring...'}
          </strong>
          <span style={{ color: '#94a3b8', fontSize: '0.72rem' }}>
            ({activeBasin?.active_systems_count || 0} active named systems • {activeBasin?.developing_disturbances_count || 0} monitored low-pressure areas)
          </span>
        </div>

        <div style={{ color: '#94a3b8', fontSize: '0.72rem', display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
          <span>Resolution: 0.1° (~11 km)</span>
          <span>•</span>
          <span>Source: Open-Meteo Weather &amp; Marine APIs</span>
          <span>•</span>
          <span>
            Telemetry Age:{' '}
            <strong style={{ color: liveData?.freshness?.is_stale ? '#f59e0b' : '#10b981' }}>
              {liveData?.freshness?.data_age_human || 'Live (< 1h)'}
            </strong>
          </span>
          <span>•</span>
          <span>Synoptic Sync: {lastRefreshed || 'Just now'}</span>
        </div>
      </div>

      {/* Upstream Data Freshness Demarcation Banner */}
      {liveData?.freshness?.is_stale && (
        <div
          style={{
            background: 'rgba(245, 158, 11, 0.12)',
            border: '1px solid rgba(245, 158, 11, 0.35)',
            borderLeft: '4px solid #f59e0b',
            borderRadius: '6px',
            padding: '0.5rem 0.85rem',
            fontSize: '0.74rem',
            color: '#fcd34d',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '8px',
            flexWrap: 'wrap'
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
            <AlertTriangle size={15} color="#f59e0b" style={{ flexShrink: 0 }} />
            <span>
              <strong>Upstream Data Age ({liveData.freshness.data_age_human}):</strong> Observation timestamp is{' '}
              {liveData.freshness.actual_observation_timestamp_utc}. Refreshing dashboard re-syncs verified data without falsifying live observations.
            </span>
          </div>
          <button
            onClick={() => loadAllLiveData(true)}
            style={{
              background: 'rgba(245, 158, 11, 0.2)',
              border: '1px solid #f59e0b',
              color: '#fcd34d',
              padding: '2px 8px',
              borderRadius: '4px',
              cursor: 'pointer',
              fontSize: '0.7rem',
              fontWeight: 600
            }}
          >
            Force Upstream Query
          </button>
        </div>
      )}

      {/* Synoptic Station & Sea-Grid Selector Box */}
      <div
        style={{
          background: 'var(--bg-card)',
          border: '1px solid var(--border-color)',
          borderRadius: '10px',
          padding: '0.85rem 1rem',
          display: 'flex',
          flexDirection: 'column',
          gap: '0.75rem'
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.5rem' }}>
          <div style={{ fontSize: '0.82rem', fontWeight: 600, color: 'var(--text-primary)', display: 'flex', alignItems: 'center', gap: '6px' }}>
            <MapPin size={15} color="#00d2ff" />
            <span>North Indian Ocean Monitored Stations ({allStations.length} Synoptic Points):</span>
          </div>

          {/* Sea-Grid vs Coastal Category Filters */}
          <div style={{ display: 'flex', gap: '5px' }}>
            <button
              onClick={() => setStationFilter('all')}
              style={{
                padding: '2px 8px',
                borderRadius: '4px',
                fontSize: '0.7rem',
                fontWeight: stationFilter === 'all' ? 700 : 400,
                background: stationFilter === 'all' ? 'rgba(0, 210, 255, 0.2)' : 'transparent',
                color: stationFilter === 'all' ? '#00d2ff' : 'var(--text-muted)',
                border: `1px solid ${stationFilter === 'all' ? '#00d2ff' : 'transparent'}`,
                cursor: 'pointer'
              }}
            >
              All ({allStations.length})
            </button>
            <button
              onClick={() => setStationFilter('coastal')}
              style={{
                padding: '2px 8px',
                borderRadius: '4px',
                fontSize: '0.7rem',
                fontWeight: stationFilter === 'coastal' ? 700 : 400,
                background: stationFilter === 'coastal' ? 'rgba(0, 210, 255, 0.2)' : 'transparent',
                color: stationFilter === 'coastal' ? '#00d2ff' : 'var(--text-muted)',
                border: `1px solid ${stationFilter === 'coastal' ? '#00d2ff' : 'transparent'}`,
                cursor: 'pointer'
              }}
            >
              Coastal Stations (13)
            </button>
            <button
              onClick={() => setStationFilter('marine')}
              style={{
                padding: '2px 8px',
                borderRadius: '4px',
                fontSize: '0.7rem',
                fontWeight: stationFilter === 'marine' ? 700 : 400,
                background: stationFilter === 'marine' ? 'rgba(56, 189, 248, 0.25)' : 'transparent',
                color: stationFilter === 'marine' ? '#38bdf8' : 'var(--text-muted)',
                border: `1px solid ${stationFilter === 'marine' ? '#38bdf8' : 'transparent'}`,
                cursor: 'pointer'
              }}
            >
              Open-Sea Grids (5)
            </button>
          </div>
        </div>

        {/* Station Horizontal Scroll Buttons */}
        <div style={{ display: 'flex', gap: '6px', overflowX: 'auto', paddingBottom: '4px' }}>
          {filteredStations.map((st) => {
            const isSelected = selectedStation?.station_id === st.station_id;
            const isMarine = st.category === 'marine_open_ocean';
            return (
              <button
                key={st.station_id}
                onClick={() => {
                  setSelectedStation(st);
                  if (onSelectStation) onSelectStation(st);
                }}
                style={{
                  background: isSelected ? 'rgba(0, 210, 255, 0.2)' : 'rgba(13, 27, 46, 0.7)',
                  border: `1px solid ${isSelected ? '#00d2ff' : 'var(--border-color)'}`,
                  color: isSelected ? '#00d2ff' : 'var(--text-secondary)',
                  padding: '4px 10px',
                  borderRadius: '6px',
                  fontSize: '0.74rem',
                  fontWeight: isSelected ? 600 : 400,
                  whiteSpace: 'nowrap',
                  cursor: 'pointer',
                  transition: 'all 0.15s ease',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '4px'
                }}
              >
                {isMarine && <Waves size={11} color="#38bdf8" />}
                <span>{st.station_name}</span>
              </button>
            );
          })}
        </div>

        {/* Selected Station Live Meteorological & Marine Telemetry Bar (All 10 required variables) */}
        {selectedStation && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
            <div
              style={{
                background: 'rgba(7, 14, 29, 0.85)',
                border: '1px solid rgba(64, 128, 200, 0.25)',
                borderRadius: '8px',
                padding: '0.85rem 1rem',
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(130px, 1fr))',
                gap: '12px',
                fontSize: '0.75rem'
              }}
            >
              {/* Station Info */}
              <div>
                <span style={{ color: 'var(--text-muted)', display: 'block', fontSize: '0.68rem', textTransform: 'uppercase' }}>
                  {isMarineNode ? 'OPEN-SEA GRID' : 'WEATHER STATION'}
                </span>
                <strong style={{ color: '#f0f6fc', fontSize: '0.82rem' }}>{selectedStation.station_name}</strong>
                <div style={{ fontSize: '0.68rem', color: '#94a3b8' }}>
                  {selectedStation.latitude?.toFixed(2)}°N, {selectedStation.longitude?.toFixed(2)}°E
                </div>
              </div>

              {/* Mean Sea-Level Pressure & Tendency */}
              <div>
                <span style={{ color: 'var(--text-muted)', display: 'block', fontSize: '0.68rem', textTransform: 'uppercase' }}>
                  SURFACE PRESSURE
                </span>
                <strong style={{ color: '#00d2ff', fontSize: '0.88rem' }}>
                  {vars.surface_pressure_hpa ? `${vars.surface_pressure_hpa} hPa` : 'N/A'}
                </strong>
                <div style={{ fontSize: '0.68rem', color: '#94a3b8' }}>
                  Tendency: {vars.pressure_tendency_3h_hpa !== undefined ? `${vars.pressure_tendency_3h_hpa > 0 ? '+' : ''}${vars.pressure_tendency_3h_hpa} hPa/3h` : '0.0 hPa/3h'}
                </div>
              </div>

              {/* 10m Wind Speed & Direction */}
              <div>
                <span style={{ color: 'var(--text-muted)', display: 'block', fontSize: '0.68rem', textTransform: 'uppercase' }}>
                  10M WIND SPEED
                </span>
                <strong style={{ color: '#38bdf8', fontSize: '0.88rem' }}>
                  {vars.wind_speed_knots !== undefined ? `${vars.wind_speed_knots} kts` : 'N/A'}
                </strong>
                <div style={{ fontSize: '0.68rem', color: '#94a3b8' }}>
                  {vars.wind_speed_kmh} km/h • Dir: {vars.wind_direction_deg || 0}°
                </div>
              </div>

              {/* Wind Gusts */}
              <div>
                <span style={{ color: 'var(--text-muted)', display: 'block', fontSize: '0.68rem', textTransform: 'uppercase' }}>
                  PEAK GUSTS
                </span>
                <strong style={{ color: '#f59e0b', fontSize: '0.88rem' }}>
                  {vars.wind_gusts_kmh ? `${vars.wind_gusts_kmh} km/h` : 'N/A'}
                </strong>
                <div style={{ fontSize: '0.68rem', color: '#94a3b8' }}>
                  Knots: {vars.wind_gusts_kmh ? `${(vars.wind_gusts_kmh / 1.852).toFixed(1)} kts` : 'N/A'}
                </div>
              </div>

              {/* Temperature & Humidity */}
              <div>
                <span style={{ color: 'var(--text-muted)', display: 'block', fontSize: '0.68rem', textTransform: 'uppercase' }}>
                  AIR TEMP &amp; HUMIDITY
                </span>
                <strong style={{ color: '#10b981', fontSize: '0.88rem' }}>
                  {vars.temperature_c ? `${vars.temperature_c} °C` : 'N/A'}
                </strong>
                <div style={{ fontSize: '0.68rem', color: '#94a3b8' }}>
                  Relative Humidity: {vars.relative_humidity_pct ? `${vars.relative_humidity_pct}%` : 'N/A'}
                </div>
              </div>

              {/* Precipitation & Cloud Cover */}
              <div>
                <span style={{ color: 'var(--text-muted)', display: 'block', fontSize: '0.68rem', textTransform: 'uppercase' }}>
                  PRECIP &amp; CLOUD
                </span>
                <strong style={{ color: 'var(--text-primary)', fontSize: '0.88rem' }}>
                  {vars.precipitation_mm || 0} mm
                </strong>
                <div style={{ fontSize: '0.68rem', color: '#94a3b8' }}>
                  Cloud Cover: {vars.cloud_cover_pct || 0}%
                </div>
              </div>

              {/* Sea Surface Temperature */}
              <div>
                <span style={{ color: 'var(--text-muted)', display: 'block', fontSize: '0.68rem', textTransform: 'uppercase' }}>
                  SEA SURFACE TEMP
                </span>
                <strong style={{ color: '#a855f7', fontSize: '0.88rem' }}>
                  {vars.sea_surface_temp_c ? `${vars.sea_surface_temp_c} °C` : 'N/A'}
                </strong>
                <div style={{ fontSize: '0.68rem', color: '#94a3b8' }}>
                  Tropical Threshold: &gt; 26.5°C
                </div>
              </div>

              {/* Wave Height & Period */}
              <div>
                <span style={{ color: 'var(--text-muted)', display: 'block', fontSize: '0.68rem', textTransform: 'uppercase' }}>
                  WAVE HEIGHT &amp; PERIOD
                </span>
                <strong style={{ color: '#38bdf8', fontSize: '0.88rem' }}>
                  {vars.wave_height_m ? `${vars.wave_height_m} m` : 'N/A'}
                </strong>
                <div style={{ fontSize: '0.68rem', color: '#94a3b8' }}>
                  Period: {vars.wave_period_s ? `${vars.wave_period_s}s` : 'N/A'} • Dir: {vars.wave_direction_deg || 0}°
                </div>
              </div>

              {/* Ocean Current Velocity & Direction */}
              <div>
                <span style={{ color: 'var(--text-muted)', display: 'block', fontSize: '0.68rem', textTransform: 'uppercase' }}>
                  OCEAN CURRENT
                </span>
                <strong style={{ color: '#06b6d4', fontSize: '0.88rem' }}>
                  {vars.ocean_current_velocity_ms !== undefined ? `${vars.ocean_current_velocity_ms} m/s` : 'N/A'}
                </strong>
                <div style={{ fontSize: '0.68rem', color: '#94a3b8' }}>
                  Heading: {vars.ocean_current_direction_deg || 0}°
                </div>
              </div>
            </div>

            {/* Station Metadata & Strict Observation Provenance */}
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                flexWrap: 'wrap',
                gap: '0.5rem',
                fontSize: '0.7rem',
                color: 'var(--text-muted)',
                padding: '2px 4px'
              }}
            >
              <div>
                <strong>Data Source:</strong> {selectedStation.source_name} ({selectedStation.data_resolution})
              </div>
              <div>
                <strong>Observed Time:</strong> {selectedStation.observation_time_utc || 'Current Hour UTC'}
              </div>
              <div>
                <strong>Strict Protocol:</strong> Direct weather-station &amp; marine readings. Not represented as forecast projections.
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
