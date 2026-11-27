import React from 'react';
import { ShieldCheck, ExternalLink, AlertTriangle, Info, Compass, Anchor } from 'lucide-react';

export default function ImdAdvisoriesPanel({ imdWarnings = null }) {
  const stages = imdWarnings?.warning_stages || [];
  const windScale = imdWarnings?.wind_classification_scale || [];

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
      {/* Title & Statutory Header */}
      <div
        style={{
          background: 'var(--bg-card)',
          border: '1px solid var(--border-color)',
          borderRadius: '12px',
          padding: '1.25rem',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: '1rem'
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
          <ShieldCheck size={24} color="#00d2ff" />
          <div>
            <h3 style={{ fontSize: '1.15rem', fontWeight: 700, color: 'var(--text-primary)' }}>
              Official India Meteorological Department (IMD) Warning Protocol
            </h3>
            <p style={{ fontSize: '0.78rem', color: 'var(--text-muted)', marginTop: '2px' }}>
              Regional Specialized Meteorological Centre (RSMC) - Tropical Cyclones, New Delhi (WMO / ESCAP Panel).
            </p>
          </div>
        </div>

        <div style={{ display: 'flex', gap: '8px' }}>
          <a
            href="https://mausam.imd.gov.in"
            target="_blank"
            rel="noopener noreferrer"
            style={{
              padding: '5px 10px',
              borderRadius: '6px',
              background: 'rgba(56, 189, 248, 0.12)',
              border: '1px solid rgba(56, 189, 248, 0.4)',
              color: '#38bdf8',
              fontSize: '0.76rem',
              fontWeight: 600,
              display: 'flex',
              alignItems: 'center',
              gap: '4px'
            }}
          >
            <span>mausam.imd.gov.in</span>
            <ExternalLink size={12} />
          </a>
          <a
            href="https://rsmcnewdelhi.imd.gov.in"
            target="_blank"
            rel="noopener noreferrer"
            style={{
              padding: '5px 10px',
              borderRadius: '6px',
              background: 'rgba(0, 210, 255, 0.12)',
              border: '1px solid rgba(0, 210, 255, 0.4)',
              color: '#00d2ff',
              fontSize: '0.76rem',
              fontWeight: 600,
              display: 'flex',
              alignItems: 'center',
              gap: '4px'
            }}
          >
            <span>RSMC New Delhi</span>
            <ExternalLink size={12} />
          </a>
        </div>
      </div>

      {/* 4-Stage Warning Protocol Grid */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))',
          gap: '1rem'
        }}
      >
        {stages.map((stg) => (
          <div
            key={stg.stage_number}
            style={{
              background: 'var(--bg-card)',
              border: `1px solid ${stg.color_code}`,
              borderTop: `4px solid ${stg.color_code}`,
              borderRadius: '10px',
              padding: '1rem',
              display: 'flex',
              flexDirection: 'column',
              gap: '0.65rem'
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span
                style={{
                  background: `${stg.color_code}22`,
                  color: stg.color_code,
                  fontWeight: 700,
                  fontSize: '0.72rem',
                  padding: '2px 8px',
                  borderRadius: '4px',
                  textTransform: 'uppercase'
                }}
              >
                Stage {stg.stage_number}
              </span>
              <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>
                {stg.color_name}
              </span>
            </div>

            <h4 style={{ fontSize: '1.05rem', fontWeight: 800, color: 'var(--text-primary)' }}>
              {stg.stage_name}
            </h4>

            <div style={{ fontSize: '0.74rem', color: '#f59e0b', fontWeight: 600 }}>
              {stg.lead_time_hours}
            </div>

            <p style={{ fontSize: '0.76rem', color: 'var(--text-secondary)', lineHeight: 1.45 }}>
              {stg.description}
            </p>

            <div style={{ fontSize: '0.7rem', color: 'var(--text-muted)', borderTop: '1px solid rgba(64, 128, 200, 0.15)', paddingTop: '6px' }}>
              <strong>Target Audience:</strong> {stg.target_audience}
            </div>
          </div>
        ))}
      </div>

      {/* IMD 3-Minute Sustained Wind Classification Scale Table */}
      <div
        style={{
          background: 'var(--bg-card)',
          border: '1px solid var(--border-color)',
          borderRadius: '12px',
          padding: '1.25rem',
          display: 'flex',
          flexDirection: 'column',
          gap: '0.75rem'
        }}
      >
        <h4 style={{ fontSize: '0.95rem', fontWeight: 700, color: 'var(--text-primary)' }}>
          Official IMD 3-Minute Sustained Wind Intensity Scale
        </h4>
        <div style={{ overflowX: 'auto' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.78rem', textAlign: 'left' }}>
            <thead>
              <tr style={{ borderBottom: '1px solid var(--border-color)', color: 'var(--text-muted)' }}>
                <th style={{ padding: '8px' }}>Cyclone Classification</th>
                <th style={{ padding: '8px' }}>Sustained Wind (Knots)</th>
                <th style={{ padding: '8px' }}>Sustained Wind (km/h)</th>
                <th style={{ padding: '8px' }}>Stage Designation</th>
              </tr>
            </thead>
            <tbody>
              {windScale.map((row, i) => (
                <tr key={i} style={{ borderBottom: '1px solid rgba(64, 128, 200, 0.1)' }}>
                  <td style={{ padding: '8px', fontWeight: 600, color: i >= 4 ? '#ef4444' : i >= 2 ? '#f59e0b' : '#38bdf8' }}>
                    {row.category}
                  </td>
                  <td style={{ padding: '8px' }}>{row.sustained_wind_knots} kts</td>
                  <td style={{ padding: '8px' }}>{row.sustained_wind_kmh} km/h</td>
                  <td style={{ padding: '8px', color: 'var(--text-secondary)' }}>{row.stage}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Port Danger Signals Guidance Card */}
      <div
        style={{
          background: 'rgba(13, 27, 46, 0.65)',
          border: '1px solid var(--border-color)',
          borderRadius: '10px',
          padding: '1rem 1.25rem',
          display: 'flex',
          flexDirection: 'column',
          gap: '0.5rem',
          fontSize: '0.78rem',
          color: 'var(--text-secondary)'
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '6px', color: 'var(--accent-cyan)', fontWeight: 700 }}>
          <Anchor size={16} />
          <span>IMD Indian Port Danger Warning Signals (Signals 1 to 11)</span>
        </div>
        <div>
          • <strong>Signal 1–2 (Cautionary):</strong> Squally weather in deep ocean; ports not directly threatened.<br />
          • <strong>Signal 3–4 (Local Caution &amp; Warning):</strong> Port threatened by squally winds (up to 33 kts) from depression or early cyclonic system.<br />
          • <strong>Signal 5–7 (Danger Signals):</strong> Cyclone of moderate/severe intensity expected to cross coast keeping port to right (Signal 5), left (Signal 6), or directly over/near port (Signal 7).<br />
          • <strong>Signal 8–10 (Great Danger Signals):</strong> Very Severe / Extremely Severe Cyclone expected to cross coast directly (Signal 10) with wind speeds exceeding 64 knots.<br />
          • <strong>Signal 11 (Failure of Communications):</strong> All telecommunication channels severed with local meteorological warning center.
        </div>
      </div>
    </div>
  );
}
