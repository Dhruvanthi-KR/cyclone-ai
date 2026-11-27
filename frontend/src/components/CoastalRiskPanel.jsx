import React from 'react';
import { Shield, ShieldAlert, Wind, AlertTriangle, Compass, Clock, MapPin, CheckCircle, Info } from 'lucide-react';

export default function CoastalRiskPanel({ coastalRisks, isLoading = false }) {
  const cards = coastalRisks?.coastal_cards || [];

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
      {/* Header with Statutory Demarcation Banner */}
      <div
        style={{
          background: 'linear-gradient(90deg, rgba(15, 30, 54, 0.95), rgba(7, 14, 29, 0.95))',
          border: '1px solid rgba(64, 128, 200, 0.3)',
          borderLeft: '4px solid #f59e0b',
          borderRadius: '10px',
          padding: '0.85rem 1.25rem',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: '0.75rem'
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
          <ShieldAlert size={22} color="#f59e0b" />
          <div>
            <h3 style={{ fontSize: '1rem', fontWeight: 700, color: 'var(--text-primary)' }}>
              Coastal Risk Monitoring &amp; State Early Warning Status
            </h3>
            <p style={{ fontSize: '0.74rem', color: 'var(--text-muted)', marginTop: '2px' }}>
              Continuous multi-sector monitoring across 5 critical Indian coastal states: Andhra Pradesh, Odisha, West Bengal, Tamil Nadu, and Gujarat.
            </p>
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '0.72rem', color: 'var(--text-secondary)' }}>
          <span style={{ width: '8px', height: '8px', borderRadius: '50%', background: '#10b981', display: 'inline-block' }} /> Green: Normal
          <span style={{ width: '8px', height: '8px', borderRadius: '50%', background: '#eab308', display: 'inline-block', marginLeft: '6px' }} /> Yellow: Alert
          <span style={{ width: '8px', height: '8px', borderRadius: '50%', background: '#f97316', display: 'inline-block', marginLeft: '6px' }} /> Orange: Warning
          <span style={{ width: '8px', height: '8px', borderRadius: '50%', background: '#ef4444', display: 'inline-block', marginLeft: '6px' }} /> Red: Landfall
        </div>
      </div>

      {/* 5 Coastal Cards Grid */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))',
          gap: '1rem'
        }}
      >
        {cards.map((card) => {
          const isWarningActive = card.official_imd_warning_level !== 'Green - Normal';

          return (
            <div
              key={card.state_id}
              style={{
                background: 'var(--bg-card)',
                border: `1px solid ${isWarningActive ? card.official_imd_warning_color : 'var(--border-color)'}`,
                borderRadius: '10px',
                padding: '1rem',
                display: 'flex',
                flexDirection: 'column',
                gap: '0.75rem',
                transition: 'transform 0.2s ease, border-color 0.2s ease'
              }}
            >
              {/* Card Header: State & Sector */}
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                <div>
                  <h4 style={{ fontSize: '1.05rem', fontWeight: 800, color: 'var(--text-primary)' }}>
                    {card.state_name}
                  </h4>
                  <span style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>
                    {card.sector_name}
                  </span>
                </div>

                {/* State Tag */}
                <span
                  style={{
                    background: 'rgba(0, 210, 255, 0.12)',
                    color: 'var(--accent-cyan)',
                    padding: '2px 6px',
                    borderRadius: '4px',
                    fontSize: '0.68rem',
                    fontWeight: 700,
                    fontFamily: 'var(--font-mono)'
                  }}
                >
                  {card.state_id} COAST
                </span>
              </div>

              {/* Distances & Wind Metrics */}
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(2, 1fr)',
                  gap: '6px',
                  fontSize: '0.76rem',
                  background: 'rgba(7, 14, 29, 0.6)',
                  padding: '8px',
                  borderRadius: '6px'
                }}
              >
                <div>
                  <span style={{ color: 'var(--text-muted)', display: 'block', fontSize: '0.68rem' }}>Current Distance</span>
                  <strong style={{ color: '#00d2ff', fontSize: '0.84rem' }}>{card.current_cyclone_distance_km} km</strong>
                </div>
                <div>
                  <span style={{ color: 'var(--text-muted)', display: 'block', fontSize: '0.68rem' }}>Forecast Proximity</span>
                  <strong style={{ color: '#f59e0b', fontSize: '0.84rem' }}>{card.forecast_proximity_km} km</strong>
                </div>
                <div>
                  <span style={{ color: 'var(--text-muted)', display: 'block', fontSize: '0.68rem' }}>Expected Wind</span>
                  <strong style={{ color: 'var(--text-primary)' }}>{card.expected_max_wind_kmh} km/h</strong>
                </div>
                <div>
                  <span style={{ color: 'var(--text-muted)', display: 'block', fontSize: '0.68rem' }}>Peak Gust</span>
                  <strong style={{ color: '#f59e0b' }}>{card.expected_max_gust_kmh} km/h</strong>
                </div>
              </div>

              {/* Arrival Window */}
              <div style={{ fontSize: '0.74rem', color: 'var(--text-secondary)', display: 'flex', alignItems: 'center', gap: '6px' }}>
                <Clock size={13} color="var(--accent-cyan)" />
                <span>
                  <strong>Arrival Window:</strong> {card.estimated_arrival_window}
                </span>
              </div>

              <hr style={{ border: 'none', borderTop: '1px solid rgba(64, 128, 200, 0.15)' }} />

              {/* Official IMD Warning Status Section */}
              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '4px' }}>
                  <span style={{ fontSize: '0.68rem', textTransform: 'uppercase', color: 'var(--text-muted)', fontWeight: 700 }}>
                    Official IMD Warning
                  </span>
                  <span
                    style={{
                      background: `${card.official_imd_warning_color}22`,
                      border: `1px solid ${card.official_imd_warning_color}`,
                      color: card.official_imd_warning_color,
                      fontSize: '0.68rem',
                      fontWeight: 700,
                      padding: '1px 6px',
                      borderRadius: '4px'
                    }}
                  >
                    {card.official_imd_warning_level}
                  </span>
                </div>
                <p style={{ fontSize: '0.72rem', color: 'var(--text-secondary)', lineHeight: 1.4 }}>
                  {card.official_imd_advisory}
                </p>
              </div>

              {/* Experimental AI Risk Section */}
              <div
                style={{
                  background: 'rgba(13, 27, 46, 0.7)',
                  border: '1px dashed rgba(64, 128, 200, 0.3)',
                  borderRadius: '6px',
                  padding: '6px 8px',
                  fontSize: '0.72rem'
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '3px' }}>
                  <span style={{ color: 'var(--accent-cyan)', fontWeight: 600 }}>
                    AI Experimental Risk (Model A/B):
                  </span>
                  <strong style={{ color: card.ai_experimental_risk_level === 'Severe' ? '#ef4444' : card.ai_experimental_risk_level === 'High' ? '#f97316' : '#10b981' }}>
                    {card.ai_experimental_risk_level} ({card.ai_experimental_risk_score_pct}%)
                  </strong>
                </div>
                <div style={{ fontSize: '0.68rem', color: 'var(--text-muted)' }}>
                  {card.ai_risk_rationale?.join(' • ')}
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Statutory Demarcation Footer Notice */}
      <div
        style={{
          background: 'rgba(13, 27, 46, 0.45)',
          border: '1px solid rgba(64, 128, 200, 0.2)',
          borderRadius: '8px',
          padding: '0.75rem 1rem',
          fontSize: '0.74rem',
          color: 'var(--text-muted)',
          display: 'flex',
          alignItems: 'center',
          gap: '8px'
        }}
      >
        <Info size={16} color="var(--accent-cyan)" style={{ flexShrink: 0 }} />
        <div>
          <strong>Strict Demarcation:</strong> AI Experimental Risk is computed from numerical gradient-boosted features (Model A/B under SIH26070). It does <em>not</em> constitute an official IMD port warning, orange/red alert, or evacuation mandate. Official government alerts are issued exclusively by the India Meteorological Department.
        </div>
      </div>
    </div>
  );
}
