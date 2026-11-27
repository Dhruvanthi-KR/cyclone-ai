import React from 'react';
import { FileText, ShieldAlert, Navigation, Wind, Compass, Clock, MapPin, ExternalLink, RefreshCw, AlertCircle, CheckCircle2 } from 'lucide-react';

export default function CycloneSituationReport({
  report,
  isLoading = false,
  onRefresh = null,
  isTestMode = false,
  onToggleTestMode = null
}) {
  if (isLoading && !report) {
    return (
      <div style={{ background: 'var(--bg-card)', border: '1px solid var(--border-color)', borderRadius: '12px', padding: '2rem', textAlign: 'center', color: 'var(--text-muted)' }}>
        <RefreshCw size={24} className="spinning" style={{ margin: '0 auto 10px', color: 'var(--accent-cyan)' }} />
        <div>Generating structured meteorological situation report...</div>
      </div>
    );
  }

  const isLive = report?.is_active_cyclone;
  const isHistorical = report?.is_historical_replay;

  return (
    <div
      style={{
        background: 'var(--bg-card)',
        border: '1px solid var(--border-color)',
        borderRadius: '12px',
        padding: '1.25rem',
        display: 'flex',
        flexDirection: 'column',
        gap: '1rem',
      }}
    >
      {/* Top Header: Title, State Badge, & Source Link */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '0.75rem' }}>
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <FileText size={20} color="var(--accent-cyan)" />
            <h3 style={{ fontSize: '1.15rem', fontWeight: 700, color: 'var(--text-primary)' }}>
              Cyclone Situation Report &amp; Synoptic Advisory
            </h3>
          </div>
          <p style={{ fontSize: '0.78rem', color: 'var(--text-muted)', marginTop: '2px' }}>
            Structured meteorological summary synthesized from verified observation fixes, RSMC bulletins, and AI 2.0 multi-horizon projections.
          </p>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          {/* Active Status Badge */}
          <span
            style={{
              padding: '3px 8px',
              borderRadius: '6px',
              fontSize: '0.74rem',
              fontWeight: 700,
              background: isLive ? 'rgba(239, 68, 68, 0.2)' : isHistorical ? 'rgba(168, 85, 247, 0.2)' : 'rgba(16, 185, 129, 0.18)',
              border: `1px solid ${isLive ? '#ef4444' : isHistorical ? '#a855f7' : '#10b981'}`,
              color: isLive ? '#ef4444' : isHistorical ? '#c084fc' : '#10b981',
              display: 'flex',
              alignItems: 'center',
              gap: '4px'
            }}
          >
            {isLive ? <AlertCircle size={12} /> : isHistorical ? <Compass size={12} /> : <CheckCircle2 size={12} />}
            {isLive ? 'ACTIVE CYCLONE IN EFFECT' : isHistorical ? 'HISTORICAL REPLAY' : 'TRANQUIL BASIN STATUS'}
          </span>

          {/* Bulletin Link */}
          <a
            href={report?.official_bulletin_url || 'https://rsmcnewdelhi.imd.gov.in'}
            target="_blank"
            rel="noopener noreferrer"
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '4px',
              padding: '3px 8px',
              borderRadius: '6px',
              border: '1px solid rgba(56, 189, 248, 0.35)',
              background: 'rgba(56, 189, 248, 0.1)',
              color: '#38bdf8',
              fontSize: '0.74rem',
              fontWeight: 600
            }}
            title="View original official bulletin on RSMC New Delhi portal"
          >
            <span>RSMC Portal</span>
            <ExternalLink size={11} />
          </a>
        </div>
      </div>

      {/* Telemetry Grid */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))',
          gap: '0.75rem',
          background: 'rgba(7, 14, 29, 0.65)',
          padding: '0.85rem',
          borderRadius: '8px',
          border: '1px solid rgba(64, 128, 200, 0.2)'
        }}
      >
        <div>
          <span style={{ fontSize: '0.68rem', color: 'var(--text-muted)', display: 'block', textTransform: 'uppercase' }}>
            System Identification
          </span>
          <strong style={{ fontSize: '0.92rem', color: 'var(--text-primary)' }}>
            {report?.storm_name || 'No Active Cyclone'}
          </strong>
          <div style={{ fontSize: '0.72rem', color: isLive ? '#f59e0b' : 'var(--text-secondary)' }}>
            {report?.classification || 'Tranquil'}
          </div>
        </div>

        <div>
          <span style={{ fontSize: '0.68rem', color: 'var(--text-muted)', display: 'block', textTransform: 'uppercase' }}>
            Current Location
          </span>
          <strong style={{ fontSize: '0.92rem', color: report?.current_location ? '#00d2ff' : 'var(--text-muted)' }}>
            {report?.current_location?.latitude !== undefined && report?.current_location?.longitude !== undefined
              ? `${report.current_location.latitude.toFixed(2)}°N, ${report.current_location.longitude.toFixed(2)}°E`
              : 'No Active Center'}
          </strong>
          <div style={{ fontSize: '0.72rem', color: 'var(--text-secondary)' }}>
            {report?.current_location?.subbasin || 'Basin Tranquil / Normal'}
          </div>
        </div>

        <div>
          <span style={{ fontSize: '0.68rem', color: 'var(--text-muted)', display: 'block', textTransform: 'uppercase' }}>
            Sustained Wind &amp; Pressure
          </span>
          <strong style={{ fontSize: '0.92rem', color: '#38bdf8' }}>
            {report?.sustained_wind_speed_knots !== undefined ? `${report.sustained_wind_speed_knots} kts (${report.sustained_wind_speed_kmh} km/h)` : 'N/A'}
          </strong>
          <div style={{ fontSize: '0.72rem', color: '#f59e0b' }}>
            Central: {report?.central_pressure_hpa ? `${report.central_pressure_hpa} hPa` : 'N/A'}
          </div>
        </div>

        <div>
          <span style={{ fontSize: '0.68rem', color: 'var(--text-muted)', display: 'block', textTransform: 'uppercase' }}>
            Translation Motion
          </span>
          <strong style={{ fontSize: '0.92rem', color: '#10b981' }}>
            {report?.movement_direction?.degrees ? `${report.movement_direction.degrees}° (${report.movement_direction.cardinal})` : 'Stationary / Normal'}
          </strong>
          <div style={{ fontSize: '0.72rem', color: 'var(--text-secondary)' }}>
            Speed: {report?.movement_speed_kmh ? `${report.movement_speed_kmh} km/h (${report.movement_speed_knots} kts)` : 'N/A'}
          </div>
        </div>
      </div>

      {/* Structured Synoptic Summary Prose Box */}
      <div
        style={{
          background: 'rgba(13, 27, 46, 0.75)',
          border: '1px solid rgba(64, 128, 200, 0.25)',
          borderRadius: '8px',
          padding: '0.85rem 1rem',
          fontSize: '0.82rem',
          lineHeight: 1.6,
          color: 'var(--text-primary)',
          whiteSpace: 'pre-line'
        }}
      >
        <div style={{ fontSize: '0.72rem', textTransform: 'uppercase', color: 'var(--accent-cyan)', fontWeight: 700, marginBottom: '6px', letterSpacing: '0.5px' }}>
          Official RSMC Bulletin Excerpt &amp; Synthesis
        </div>
        {report?.structured_synoptic_summary || 'No synoptic advisory available.'}
      </div>

      {/* Multi-Horizon Predicted Track Summary Table (If available) */}
      {report?.predicted_track_summary && report.predicted_track_summary.length > 0 && (
        <div>
          <div style={{ fontSize: '0.78rem', fontWeight: 600, color: 'var(--text-primary)', marginBottom: '6px' }}>
            Multi-Horizon Track &amp; Intensity Guidance (+6h to +72h):
          </div>
          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.76rem', textAlign: 'left' }}>
              <thead>
                <tr style={{ borderBottom: '1px solid var(--border-color)', color: 'var(--text-muted)' }}>
                  <th style={{ padding: '6px' }}>Horizon</th>
                  <th style={{ padding: '6px' }}>Coordinates</th>
                  <th style={{ padding: '6px' }}>Intensity</th>
                  <th style={{ padding: '6px' }}>Pressure</th>
                  <th style={{ padding: '6px' }}>IMD Category</th>
                  <th style={{ padding: '6px' }}>Uncertainty</th>
                </tr>
              </thead>
              <tbody>
                {report.predicted_track_summary.map((row, i) => (
                  <tr key={i} style={{ borderBottom: '1px solid rgba(64, 128, 200, 0.1)' }}>
                    <td style={{ padding: '6px', fontWeight: 600, color: 'var(--accent-cyan)' }}>{row.horizon}</td>
                    <td style={{ padding: '6px' }}>{row.coordinates}</td>
                    <td style={{ padding: '6px' }}>{row.wind_speed}</td>
                    <td style={{ padding: '6px' }}>{row.central_pressure}</td>
                    <td style={{ padding: '6px', color: '#f59e0b' }}>{row.category}</td>
                    <td style={{ padding: '6px', color: 'var(--text-muted)' }}>{row.uncertainty_radius}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Potentially Affected Coastal Regions */}
      {report?.potentially_affected_coastal_regions && report.potentially_affected_coastal_regions.length > 0 && (
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap', fontSize: '0.76rem' }}>
          <span style={{ color: 'var(--text-muted)', fontWeight: 600 }}>Potentially Affected Coastal Sectors:</span>
          {report.potentially_affected_coastal_regions.map((region, i) => (
            <span
              key={i}
              style={{
                background: 'rgba(239, 68, 68, 0.15)',
                color: '#f87171',
                border: '1px solid rgba(239, 68, 68, 0.35)',
                padding: '2px 8px',
                borderRadius: '4px',
                fontWeight: 600
              }}
            >
              {region}
            </span>
          ))}
        </div>
      )}

      {/* Timestamps & Authority Attribution Footer */}
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: '0.5rem',
          borderTop: '1px solid rgba(64, 128, 200, 0.15)',
          paddingTop: '0.5rem',
          fontSize: '0.72rem',
          color: 'var(--text-muted)'
        }}
      >
        <div>
          <strong>Authority:</strong> {report?.official_bulletin?.issued_by || 'RSMC New Delhi / IMD'}
        </div>
        {report?.freshness?.data_age_human && (
          <div>
            <strong>Data Age:</strong>{' '}
            <span style={{ color: report.freshness.is_stale ? '#f59e0b' : '#10b981', fontWeight: 600 }}>
              {report.freshness.data_age_human} ({report.freshness.freshness_status.toUpperCase()})
            </span>
          </div>
        )}
        <div>
          <strong>Bulletin Published:</strong> {report?.bulletin_publication_ist || report?.bulletin_publication_utc || 'Current Synoptic Hour'}
        </div>
      </div>
    </div>
  );
}
