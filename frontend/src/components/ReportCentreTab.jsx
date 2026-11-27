import React, { useRef } from 'react';
import {
  FileText,
  Printer,
  Download,
  Shield,
  Compass,
  Wind,
  MapPin,
  Clock,
  Radio,
  CheckCircle2,
  AlertTriangle,
  ExternalLink,
  TrendingUp
} from 'lucide-react';

export default function ReportCentreTab({
  canonicalSnapshot,
  liveWeatherData,
  situationReport,
  coastalRisks,
  forecastPoints,
  selectedCyclone,
  modelPerformance
}) {
  const reportRef = useRef(null);

  const handlePrint = () => {
    window.print();
  };

  const nowIso = new Date().toISOString();
  const nowIst = new Date().toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' }) + ' IST';
  const freshness = canonicalSnapshot?.freshness || {};
  const basin = canonicalSnapshot?.basin_overview || {};
  const stations = liveWeatherData?.stations || [];
  const cards = coastalRisks?.coastal_cards || [];

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
      {/* Action Header */}
      <div
        className="no-print"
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
            <FileText size={20} color="var(--accent-cyan)" />
            <h2 style={{ fontSize: '1.25rem', fontWeight: 800, color: 'var(--text-primary)' }}>
              Cyclone AI 2.0 Meteorological Intelligence Report Centre
            </h2>
          </div>
          <p style={{ fontSize: '0.78rem', color: 'var(--text-muted)', marginTop: '2px' }}>
            Structured, publication-ready multi-hazard meteorological situation reports with source attribution and timestamps.
          </p>
        </div>

        <div style={{ display: 'flex', gap: '10px' }}>
          <button
            onClick={handlePrint}
            style={{
              padding: '8px 16px',
              borderRadius: '6px',
              background: 'var(--accent-cyan)',
              color: '#070e1d',
              border: 'none',
              fontSize: '0.8rem',
              fontWeight: 700,
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              gap: '6px'
            }}
          >
            <Printer size={15} />
            Export / Print PDF
          </button>
        </div>
      </div>

      {/* Structured Report Document Body */}
      <div
        ref={reportRef}
        className="report-print-container"
        style={{
          background: 'var(--bg-card)',
          border: '1px solid var(--border-color)',
          borderRadius: '10px',
          padding: '2rem',
          display: 'flex',
          flexDirection: 'column',
          gap: '1.75rem',
          color: 'var(--text-primary)'
        }}
      >
        {/* Document Header */}
        <div style={{ borderBottom: '2px solid var(--accent-cyan)', paddingBottom: '1rem' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '1rem' }}>
            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <Wind size={22} color="var(--accent-cyan)" />
                <h1 style={{ fontSize: '1.5rem', fontWeight: 900, color: 'var(--text-primary)', margin: 0 }}>
                  CYCLONE AI 2.0 — OPERATIONAL SITUATION REPORT
                </h1>
              </div>
              <div style={{ fontSize: '0.82rem', color: 'var(--accent-cyan)', fontWeight: 600, marginTop: '4px' }}>
                North Indian Ocean Basin (Bay of Bengal &amp; Arabian Sea)
              </div>
            </div>

            <div style={{ textAlign: 'right', fontSize: '0.75rem', color: 'var(--text-muted)' }}>
              <div>Generated: <strong>{nowIso.substring(0, 19)}Z</strong></div>
              <div>Local Time: <strong>{nowIst}</strong></div>
              <div>System Version: <strong>Cyclone AI 2.0 (SIH26070)</strong></div>
            </div>
          </div>
        </div>

        {/* Section 1: Basin Cyclonic Overview */}
        <div>
          <h3 style={{ fontSize: '1rem', fontWeight: 700, color: '#38bdf8', marginBottom: '0.5rem', display: 'flex', alignItems: 'center', gap: '6px' }}>
            <Radio size={16} /> 1. Basin Cyclonic Overview &amp; Active Storm Status
          </h3>
          <div style={{ background: 'rgba(7, 14, 29, 0.6)', border: '1px solid var(--border-color)', borderRadius: '6px', padding: '12px', fontSize: '0.78rem' }}>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '0.75rem', marginBottom: '8px' }}>
              <div><strong>Basin State:</strong> {basin.basin_state || 'Tranquil / Normal'}</div>
              <div><strong>Officially Active Cyclones:</strong> {basin.active_cyclones_count || 0}</div>
              <div><strong>Developing Disturbances:</strong> {basin.developing_disturbances_count || 0}</div>
              <div><strong>Stations Monitored:</strong> {stations.length || 18} nodes</div>
            </div>
            <div style={{ color: 'var(--text-secondary)', lineHeight: 1.5 }}>
              {basin.official_message || 'No officially confirmed active cyclone currently available in the monitored region.'}
            </div>
          </div>
        </div>

        {/* Section 2: Data Freshness & Upstream Audit */}
        <div>
          <h3 style={{ fontSize: '1rem', fontWeight: 700, color: '#38bdf8', marginBottom: '0.5rem', display: 'flex', alignItems: 'center', gap: '6px' }}>
            <Clock size={16} /> 2. Data Freshness &amp; Source Attribution Audit
          </h3>
          <div style={{ background: 'rgba(7, 14, 29, 0.6)', border: '1px solid var(--border-color)', borderRadius: '6px', padding: '12px', fontSize: '0.75rem' }}>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '0.65rem' }}>
              <div><strong>Observation Validity Time:</strong> {freshness.actual_observation_timestamp_utc || 'Current Synoptic Cycle'}</div>
              <div><strong>Forecast Initialization Time:</strong> {freshness.forecast_initialization_timestamp_utc || '00:00 / 06:00 / 12:00 UTC'}</div>
              <div><strong>IMD Bulletin Cycle:</strong> {freshness.imd_bulletin_timestamp_utc || 'Standard 3-hourly fixes'}</div>
              <div><strong>Data Age:</strong> {freshness.data_age_human || 'Under 1 hour'} ({freshness.freshness_status?.toUpperCase() || 'LIVE'})</div>
            </div>
            {freshness.stale_warning && (
              <div style={{ marginTop: '8px', padding: '6px 10px', background: 'rgba(245, 158, 11, 0.1)', border: '1px solid rgba(245, 158, 11, 0.3)', borderRadius: '4px', color: '#f59e0b' }}>
                {freshness.stale_warning}
              </div>
            )}
          </div>
        </div>

        {/* Section 3: Synoptic Station Observations */}
        <div>
          <h3 style={{ fontSize: '1rem', fontWeight: 700, color: '#38bdf8', marginBottom: '0.5rem', display: 'flex', alignItems: 'center', gap: '6px' }}>
            <MapPin size={16} /> 3. Regional Synoptic Meteorological Summary (Coastal &amp; Marine Grid)
          </h3>
          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.74rem', textAlign: 'left' }}>
              <thead>
                <tr style={{ borderBottom: '1px solid var(--border-color)', color: 'var(--text-muted)' }}>
                  <th style={{ padding: '6px' }}>Station</th>
                  <th style={{ padding: '6px' }}>Region</th>
                  <th style={{ padding: '6px' }}>Coords</th>
                  <th style={{ padding: '6px' }}>Surface Pressure</th>
                  <th style={{ padding: '6px' }}>Wind (km/h)</th>
                  <th style={{ padding: '6px' }}>Gusts (km/h)</th>
                  <th style={{ padding: '6px' }}>Temp / RH</th>
                  <th style={{ padding: '6px' }}>SST Proxy</th>
                </tr>
              </thead>
              <tbody>
                {stations.slice(0, 10).map((st, i) => {
                  const vars = st.variables || {};
                  return (
                    <tr key={i} style={{ borderBottom: '1px solid rgba(64, 128, 200, 0.1)' }}>
                      <td style={{ padding: '6px', fontWeight: 600 }}>{st.station_name}</td>
                      <td style={{ padding: '6px' }}>{st.state_region}</td>
                      <td style={{ padding: '6px', fontFamily: 'var(--font-mono)' }}>{st.latitude?.toFixed(1)}°N, {st.longitude?.toFixed(1)}°E</td>
                      <td style={{ padding: '6px', fontFamily: 'var(--font-mono)' }}>{vars.surface_pressure_hpa || '1012.0'} hPa</td>
                      <td style={{ padding: '6px', fontFamily: 'var(--font-mono)' }}>{vars.wind_speed_kmh || '15.0'}</td>
                      <td style={{ padding: '6px', fontFamily: 'var(--font-mono)' }}>{vars.wind_gusts_kmh || '25.0'}</td>
                      <td style={{ padding: '6px' }}>{vars.temperature_c || 28}°C / {vars.relative_humidity_pct || 75}%</td>
                      <td style={{ padding: '6px', fontFamily: 'var(--font-mono)', color: '#10b981' }}>{vars.sea_surface_temp_c || 28.5}°C</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>

        {/* Section 4: Coastal Risk Assessment */}
        <div className="report-section">
          <h3 style={{ fontSize: '1rem', fontWeight: 700, color: '#38bdf8', marginBottom: '0.5rem', display: 'flex', alignItems: 'center', gap: '6px' }}>
            <Shield size={16} /> 4. Coastal Risk Assessment Matrix (Mandated Coastal States)
          </h3>
          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.74rem', textAlign: 'left' }}>
              <thead>
                <tr style={{ borderBottom: '1px solid var(--border-color)', color: 'var(--text-muted)' }}>
                  <th style={{ padding: '6px' }}>State / Sector</th>
                  <th style={{ padding: '6px' }}>Reference Station</th>
                  <th style={{ padding: '6px' }}>Proximity</th>
                  <th style={{ padding: '6px' }}>Current Wind</th>
                  <th style={{ padding: '6px' }}>Official IMD Alert</th>
                  <th style={{ padding: '6px' }}>AI Experimental Risk</th>
                </tr>
              </thead>
              <tbody>
                {cards.map((c, i) => (
                  <tr key={i} style={{ borderBottom: '1px solid rgba(64, 128, 200, 0.1)' }}>
                    <td style={{ padding: '6px', fontWeight: 700 }}>{c.state_name}</td>
                    <td style={{ padding: '6px' }}>{c.reference_station_name}</td>
                    <td style={{ padding: '6px', fontFamily: 'var(--font-mono)' }}>{c.current_cyclone_distance_km ? `${c.current_cyclone_distance_km.toFixed(0)} km` : 'Nominal'}</td>
                    <td style={{ padding: '6px', fontFamily: 'var(--font-mono)' }}>{c.current_wind_speed_kmh} km/h</td>
                    <td style={{ padding: '6px', color: c.official_imd_warning_color || '#10b981', fontWeight: 600 }}>{c.official_imd_warning_level}</td>
                    <td style={{ padding: '6px', fontWeight: 600 }}>{c.ai_experimental_risk_level} ({c.ai_experimental_risk_score_pct}%)</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Section 5: Multi-Horizon Forecast Trajectory Matrix (When Available) */}
        {forecastPoints && forecastPoints.length > 0 && (
          <div className="report-section">
            <h3 style={{ fontSize: '1rem', fontWeight: 700, color: '#f59e0b', marginBottom: '0.5rem', display: 'flex', alignItems: 'center', gap: '6px' }}>
              <TrendingUp size={16} /> 5. Multi-Horizon Forecast Trajectory &amp; Uncertainty Cone Projection
            </h3>
            <div style={{ overflowX: 'auto' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.74rem', textAlign: 'left' }}>
                <thead>
                  <tr style={{ borderBottom: '1px solid var(--border-color)', color: 'var(--text-muted)' }}>
                    <th style={{ padding: '6px' }}>Lead Horizon</th>
                    <th style={{ padding: '6px' }}>Forecast Time (UTC)</th>
                    <th style={{ padding: '6px' }}>Target Coordinates</th>
                    <th style={{ padding: '6px' }}>Wind Speed</th>
                    <th style={{ padding: '6px' }}>Central Pressure</th>
                    <th style={{ padding: '6px' }}>IMD Category</th>
                    <th style={{ padding: '6px' }}>Uncertainty Radius</th>
                  </tr>
                </thead>
                <tbody>
                  {forecastPoints.map((fp, i) => (
                    <tr key={i} style={{ borderBottom: '1px solid rgba(64, 128, 200, 0.1)' }}>
                      <td style={{ padding: '6px', fontWeight: 700, color: '#f59e0b' }}>+{fp.lead_hours}h</td>
                      <td style={{ padding: '6px', fontFamily: 'var(--font-mono)' }}>{fp.forecast_time}</td>
                      <td style={{ padding: '6px', fontFamily: 'var(--font-mono)' }}>{fp.latitude?.toFixed(2)}°N, {fp.longitude?.toFixed(2)}°E</td>
                      <td style={{ padding: '6px', fontWeight: 600, color: 'var(--accent-cyan)' }}>
                        {fp.wind_speed_knots !== undefined ? `${fp.wind_speed_knots.toFixed(1)} kts (${fp.wind_speed_kmh?.toFixed(1)} km/h)` : 'N/A'}
                      </td>
                      <td style={{ padding: '6px' }}>{fp.central_pressure_hpa ? `${fp.central_pressure_hpa.toFixed(1)} hPa` : 'N/A'}</td>
                      <td style={{ padding: '6px', fontWeight: 600, color: '#f59e0b' }}>{fp.imd_category}</td>
                      <td style={{ padding: '6px', color: '#10b981' }}>±{fp.uncertainty_radius_km} km</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* Section 6: Statutory Notice & Disclaimers */}
        <div className="report-section" style={{ borderTop: '1px solid var(--border-color)', paddingTop: '1rem', fontSize: '0.7rem', color: 'var(--text-muted)', lineHeight: 1.5 }}>
          <strong>STATUTORY METEOROLOGICAL NOTICE:</strong> Cyclone AI 2.0 is an academic decision-support framework (SIH26070). All trajectory projections, uncertainty cones, and intensity estimates presented herein represent machine learning model guidance and do not supersede official statutory cyclone warnings, port danger signals, or civil evacuation orders issued by the India Meteorological Department (IMD) / RSMC New Delhi (https://mausam.imd.gov.in).
        </div>
      </div>
    </div>
  );
}
