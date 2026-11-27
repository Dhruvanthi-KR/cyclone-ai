import React, { useState } from 'react';

/**
 * Responsive Dual-Axis Time-Series Chart for Historical Cyclone Intensity
 * Plots Maximum Sustained Wind Speed (km/h) and Central Pressure (hPa).
 */
export default function IntensityChart({ trackPoints = [], stormName = '' }) {
  const [hoverIndex, setHoverIndex] = useState(null);

  // Filter valid points with at least wind or pressure
  const validPoints = (trackPoints || []).filter(
    (pt) => pt.wind_speed_kmh !== null || pt.central_pressure_hpa !== null
  );

  if (!trackPoints || trackPoints.length === 0) {
    return (
      <div
        style={{
          height: '240px',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          color: 'var(--text-secondary)',
          fontSize: '0.85rem',
          border: '1px dashed var(--border-color)',
          borderRadius: '8px',
          padding: '1.5rem',
          textAlign: 'center',
        }}
      >
        <span style={{ color: 'var(--accent-cyan)', fontWeight: 600, marginBottom: '0.4rem' }}>
          No Cyclone Selected
        </span>
        <span>Select a storm from the Cyclone Explorer to visualize its intensity evolution.</span>
      </div>
    );
  }

  if (validPoints.length === 0) {
    return (
      <div
        style={{
          height: '240px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          color: 'var(--text-muted)',
          fontSize: '0.85rem',
          border: '1px dashed var(--border-color)',
          borderRadius: '8px',
        }}
      >
        No historical wind speed or pressure observations recorded for this event.
      </div>
    );
  }

  // Chart dimensions & margins
  const width = 640;
  const height = 240;
  const margin = { top: 30, right: 55, bottom: 45, left: 55 };
  const innerWidth = width - margin.left - margin.right;
  const innerHeight = height - margin.top - margin.bottom;

  // Compute Scales
  const winds = validPoints.map((p) => p.wind_speed_kmh).filter((v) => v !== null);
  const minWind = 0;
  const maxWind = Math.max(120, ...(winds.length > 0 ? winds : [100])) * 1.15;

  const pressures = validPoints.map((p) => p.central_pressure_hpa).filter((v) => v !== null);
  const minPress = pressures.length > 0 ? Math.min(...pressures) * 0.98 : 920;
  const maxPress = pressures.length > 0 ? Math.max(...pressures) * 1.01 : 1010;

  const getX = (idx) => {
    if (validPoints.length === 1) return margin.left + innerWidth / 2;
    return margin.left + (idx / (validPoints.length - 1)) * innerWidth;
  };

  const getYWind = (w) => {
    if (w === null || w === undefined) return null;
    return margin.top + innerHeight - ((w - minWind) / (maxWind - minWind)) * innerHeight;
  };

  const getYPressure = (p) => {
    if (p === null || p === undefined) return null;
    // Lower pressure is more intense, but standard meteorological axes plot lower pressure at the top or invert
    // We invert so deep low pressures align visually with high wind peaks
    return margin.top + ((p - minPress) / (maxPress - minPress)) * innerHeight;
  };

  // Build SVG Paths
  let windPath = '';
  let pressurePath = '';

  validPoints.forEach((pt, idx) => {
    const x = getX(idx);
    const yW = getYWind(pt.wind_speed_kmh);
    const yP = getYPressure(pt.central_pressure_hpa);

    if (yW !== null) {
      windPath += (windPath === '' ? `M ${x} ${yW}` : ` L ${x} ${yW}`);
    }
    if (yP !== null) {
      pressurePath += (pressurePath === '' ? `M ${x} ${yP}` : ` L ${x} ${yP}`);
    }
  });

  const activePoint = hoverIndex !== null ? validPoints[hoverIndex] : null;

  return (
    <div style={{ position: 'relative', width: '100%' }}>
      {/* Chart Title and Legend */}
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          marginBottom: '8px',
          fontSize: '12px',
        }}
      >
        <div style={{ color: 'var(--text-primary)', fontWeight: 600 }}>
          {stormName ? `${stormName} Intensity Evolution` : 'Cyclone Intensity Profile'}
        </div>
        <div style={{ display: 'flex', gap: '16px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
            <span style={{ width: '12px', height: '3px', background: '#00d2ff', display: 'inline-block' }} />
            <span style={{ color: '#00d2ff', fontWeight: 500 }}>Wind Speed (km/h)</span>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
            <span style={{ width: '12px', height: '3px', background: '#f59e0b', display: 'inline-block' }} />
            <span style={{ color: '#f59e0b', fontWeight: 500 }}>Pressure (hPa, inverted)</span>
          </div>
        </div>
      </div>

      <svg
        viewBox={`0 0 ${width} ${height}`}
        style={{ width: '100%', height: 'auto', overflow: 'visible', background: 'rgba(7, 14, 29, 0.4)', borderRadius: '8px' }}
        onMouseLeave={() => setHoverIndex(null)}
      >
        {/* Horizontal Grid lines */}
        {[0, 0.25, 0.5, 0.75, 1].map((pct, i) => {
          const y = margin.top + pct * innerHeight;
          const windVal = Math.round(minWind + (1 - pct) * (maxWind - minWind));
          const pressVal = Math.round(minPress + pct * (maxPress - minPress));
          return (
            <g key={i}>
              <line
                x1={margin.left}
                y1={y}
                x2={margin.left + innerWidth}
                y2={y}
                stroke="rgba(64, 128, 200, 0.15)"
                strokeDasharray="3, 3"
              />
              <text x={margin.left - 8} y={y + 3} textAnchor="end" fill="#00d2ff" fontSize="9">
                {windVal}
              </text>
              <text x={margin.left + innerWidth + 8} y={y + 3} textAnchor="start" fill="#f59e0b" fontSize="9">
                {pressVal}
              </text>
            </g>
          );
        })}

        {/* Axis Labels */}
        <text
          x={14}
          y={margin.top + innerHeight / 2}
          textAnchor="middle"
          fill="#00d2ff"
          fontSize="9"
          transform={`rotate(-90 14 ${margin.top + innerHeight / 2})`}
        >
          Wind (km/h)
        </text>
        <text
          x={width - 12}
          y={margin.top + innerHeight / 2}
          textAnchor="middle"
          fill="#f59e0b"
          fontSize="9"
          transform={`rotate(90 ${width - 12} ${margin.top + innerHeight / 2})`}
        >
          Pressure (hPa)
        </text>

        {/* Data Paths */}
        {windPath && (
          <path d={windPath} fill="none" stroke="#00d2ff" strokeWidth="2.5" strokeLinecap="round" />
        )}
        {pressurePath && (
          <path d={pressurePath} fill="none" stroke="#f59e0b" strokeWidth="2" strokeDasharray="4, 3" strokeLinecap="round" />
        )}

        {/* Data Points & Hover Targets */}
        {validPoints.map((pt, idx) => {
          const x = getX(idx);
          const yW = getYWind(pt.wind_speed_kmh);
          const isHovered = hoverIndex === idx;

          return (
            <g
              key={idx}
              onMouseEnter={() => setHoverIndex(idx)}
              style={{ cursor: 'pointer' }}
            >
              {/* Invisible wide capture area */}
              <rect
                x={x - innerWidth / (validPoints.length * 2)}
                y={margin.top}
                width={innerWidth / validPoints.length}
                height={innerHeight}
                fill="transparent"
              />
              {/* Vertical line indicator when hovered */}
              {isHovered && (
                <line
                  x1={x}
                  y1={margin.top}
                  x2={x}
                  y2={margin.top + innerHeight}
                  stroke="rgba(255, 255, 255, 0.4)"
                  strokeWidth="1"
                  strokeDasharray="2, 2"
                />
              )}
              {yW !== null && (
                <circle
                  cx={x}
                  cy={yW}
                  r={isHovered ? 5 : 2.5}
                  fill="#00d2ff"
                  stroke="#ffffff"
                  strokeWidth={isHovered ? 1.5 : 0.5}
                />
              )}
            </g>
          );
        })}

        {/* X-axis date labels */}
        {validPoints.length > 0 && (
          <>
            <text x={margin.left} y={height - 12} fill="#94a3b8" fontSize="9" textAnchor="start">
              {validPoints[0].iso_time.slice(0, 10)}
            </text>
            <text x={margin.left + innerWidth} y={height - 12} fill="#94a3b8" fontSize="9" textAnchor="end">
              {validPoints[validPoints.length - 1].iso_time.slice(0, 10)}
            </text>
          </>
        )}
      </svg>

      {/* Floating Hover Tooltip */}
      {activePoint && (
        <div
          style={{
            position: 'absolute',
            top: '40px',
            right: '65px',
            background: 'rgba(7, 14, 29, 0.95)',
            border: '1px solid rgba(0, 210, 255, 0.4)',
            borderRadius: '6px',
            padding: '8px 12px',
            fontSize: '11px',
            color: '#f0f6fc',
            pointerEvents: 'none',
            boxShadow: '0 4px 12px rgba(0, 0, 0, 0.5)',
            zIndex: 10,
          }}
        >
          <div style={{ color: '#00d2ff', fontWeight: 600 }}>{activePoint.iso_time}</div>
          <div>Wind: {activePoint.wind_speed_kmh ? `${activePoint.wind_speed_kmh.toFixed(0)} km/h (${activePoint.wind_speed_knots} kts)` : 'N/A'}</div>
          <div>Pressure: {activePoint.central_pressure_hpa ? `${activePoint.central_pressure_hpa.toFixed(0)} hPa` : 'N/A'}</div>
          {activePoint.imd_category && <div>Category: <span style={{ color: '#f59e0b' }}>{activePoint.imd_category}</span></div>}
        </div>
      )}
    </div>
  );
}

