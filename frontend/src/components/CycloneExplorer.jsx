import React, { useState, useEffect, useCallback, useRef } from 'react';
import { Search, Filter, Compass, Calendar, Wind, Gauge, MapPin, ChevronRight, Loader2, AlertCircle, RotateCcw } from 'lucide-react';
import { fetchCycloneList, fetchCycloneTrack } from '../services/api';

/**
 * Interactive Cyclone Explorer
 * Searches and queries authentic historical tracks, wind speeds, and pressures.
 */
export default function CycloneExplorer({ onSelectCyclone, selectedCycloneId, onNavigateToDashboard }) {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedYear, setSelectedYear] = useState('');
  const [selectedBasin, setSelectedBasin] = useState('');
  const [cyclones, setCyclones] = useState([]);
  const [totalCount, setTotalCount] = useState(0);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState(null);

  // Track points detail of currently selected storm
  const [activeDetail, setActiveDetail] = useState(null);
  const [isLoadingDetail, setIsLoadingDetail] = useState(false);
  const [detailError, setDetailError] = useState(null);
  const [selectedStormMeta, setSelectedStormMeta] = useState(null);
  const trackAbortRef = useRef(null);

  // Available seasons for dropdown (1990 - 2026)
  const years = Array.from({ length: 2026 - 1990 + 1 }, (_, i) => 2026 - i);

  const loadCyclones = useCallback(async () => {
    setIsLoading(true);
    setError(null);

    const result = await fetchCycloneList({
      q: searchQuery,
      year: selectedYear ? parseInt(selectedYear, 10) : undefined,
      basin: selectedBasin || undefined,
      limit: 60,
    });

    if (result.ok) {
      setCyclones(result.data.cyclones || []);
      setTotalCount(result.data.total || 0);
    } else {
      setError(result.error);
      setCyclones([]);
    }
    setIsLoading(false);
  }, [searchQuery, selectedYear, selectedBasin]);

  useEffect(() => {
    const timer = setTimeout(() => {
      loadCyclones();
    }, 250);
    return () => clearTimeout(timer);
  }, [loadCyclones]);

  // Request cancellation and safe track loading
  const handleSelectStorm = async (storm) => {
    if (!storm || !storm.storm_id) return;

    // 1. Abort any previous pending detail request
    if (trackAbortRef.current) {
      trackAbortRef.current.abort();
    }
    const controller = new AbortController();
    trackAbortRef.current = controller;

    setSelectedStormMeta(storm);
    setIsLoadingDetail(true);
    setDetailError(null);

    const result = await fetchCycloneTrack(storm.storm_id, { signal: controller.signal });

    // If aborted by newer selection, exit cleanly
    if (controller.signal.aborted) {
      return;
    }

    if (result.ok && result.data) {
      setActiveDetail(result.data);
      setDetailError(null);
      if (onSelectCyclone) {
        onSelectCyclone(result.data);
      }
    } else {
      setDetailError(result.error || 'Failed to load chronological track points.');
    }
    setIsLoadingDetail(false);
  };

  const handleRetryDetail = () => {
    if (selectedStormMeta) {
      handleSelectStorm(selectedStormMeta);
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
      {/* Controls Bar */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))',
          gap: '1rem',
          background: 'var(--bg-card)',
          padding: '1rem',
          borderRadius: '10px',
          border: '1px solid var(--border-color)',
        }}
      >
        {/* Text Search */}
        <div style={{ position: 'relative' }}>
          <Search
            size={16}
            style={{ position: 'absolute', left: '10px', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }}
          />
          <input
            type="text"
            placeholder="Search storm name (e.g. Fani, Mocha)..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            style={{
              width: '100%',
              padding: '0.55rem 0.75rem 0.55rem 2.2rem',
              background: 'var(--bg-secondary)',
              border: '1px solid var(--border-color)',
              borderRadius: '6px',
              color: 'var(--text-primary)',
              fontSize: '0.85rem',
            }}
          />
        </div>

        {/* Year Filter */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
          <Calendar size={16} color="var(--text-muted)" />
          <select
            value={selectedYear}
            onChange={(e) => setSelectedYear(e.target.value)}
            style={{
              width: '100%',
              padding: '0.55rem 0.75rem',
              background: 'var(--bg-secondary)',
              border: '1px solid var(--border-color)',
              borderRadius: '6px',
              color: 'var(--text-primary)',
              fontSize: '0.85rem',
            }}
          >
            <option value="">All Years (1990–2026)</option>
            {years.map((y) => (
              <option key={y} value={y}>
                {y} Season
              </option>
            ))}
          </select>
        </div>

        {/* Basin Filter */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
          <Compass size={16} color="var(--text-muted)" />
          <select
            value={selectedBasin}
            onChange={(e) => setSelectedBasin(e.target.value)}
            style={{
              width: '100%',
              padding: '0.55rem 0.75rem',
              background: 'var(--bg-secondary)',
              border: '1px solid var(--border-color)',
              borderRadius: '6px',
              color: 'var(--text-primary)',
              fontSize: '0.85rem',
            }}
          >
            <option value="">All Basins</option>
            <option value="BB">Bay of Bengal (BB)</option>
            <option value="AS">Arabian Sea (AS)</option>
          </select>
        </div>
      </div>

      {/* Main Explorer Responsive Two-Column Grid */}
      <div className="cyclone-explorer-grid">
        {/* Left: Storm Selection List */}
        <div
          style={{
            background: 'var(--bg-card)',
            border: '1px solid var(--border-color)',
            borderRadius: '10px',
            padding: '1rem',
            display: 'flex',
            flexDirection: 'column',
            maxHeight: '620px',
            overflow: 'hidden',
          }}
        >
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              marginBottom: '0.75rem',
              paddingBottom: '0.5rem',
              borderBottom: '1px solid var(--border-color)',
            }}
          >
            <span style={{ fontSize: '0.85rem', fontWeight: 600, color: 'var(--text-secondary)' }}>
              Historical Cyclones
            </span>
            <span style={{ fontSize: '0.75rem', color: 'var(--accent-cyan)', background: 'rgba(0, 210, 255, 0.1)', padding: '2px 8px', borderRadius: '12px' }}>
              {totalCount} Found
            </span>
          </div>

          {isLoading ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', padding: '0.5rem' }}>
              {[1, 2, 3, 4, 5].map((k) => (
                <div
                  key={k}
                  style={{
                    height: '52px',
                    borderRadius: '6px',
                    background: 'rgba(255, 255, 255, 0.04)',
                    animation: 'pulse 1.5s infinite',
                  }}
                />
              ))}
            </div>
          ) : error ? (
            <div style={{ padding: '1rem', color: 'var(--danger)', fontSize: '0.85rem', display: 'flex', gap: '8px', alignItems: 'center' }}>
              <AlertCircle size={16} />
              <span>{error}</span>
            </div>
          ) : cyclones.length === 0 ? (
            <div style={{ padding: '2rem', textAlign: 'center', color: 'var(--text-muted)', fontSize: '0.85rem' }}>
              No cyclones match your search query. Try clearing filters.
            </div>
          ) : (
            <div style={{ overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '6px', paddingRight: '4px' }}>
              {cyclones.map((storm) => {
                const isSelected = selectedCycloneId === storm.storm_id || (activeDetail && activeDetail.storm_id === storm.storm_id);
                return (
                  <div
                    key={storm.storm_id}
                    onClick={() => handleSelectStorm(storm)}
                    style={{
                      padding: '0.7rem 0.85rem',
                      borderRadius: '8px',
                      background: isSelected ? 'rgba(0, 210, 255, 0.15)' : 'rgba(13, 27, 46, 0.5)',
                      border: `1px solid ${isSelected ? 'var(--accent-cyan)' : 'var(--border-color)'}`,
                      cursor: 'pointer',
                      transition: 'all 0.15s ease',
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                    }}
                  >
                    <div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '6px', marginBottom: '2px' }}>
                        <span style={{ fontWeight: 600, color: storm.storm_name !== 'UNNAMED' ? '#00d2ff' : 'var(--text-primary)', fontSize: '0.9rem' }}>
                          {storm.storm_name}
                        </span>
                        <span style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>
                          ({storm.season})
                        </span>
                        <span
                          style={{
                            fontSize: '0.65rem',
                            padding: '1px 5px',
                            borderRadius: '4px',
                            background: storm.subbasin === 'BB' ? 'rgba(37, 99, 235, 0.2)' : 'rgba(245, 158, 11, 0.2)',
                            color: storm.subbasin === 'BB' ? '#60a5fa' : '#fcd34d',
                          }}
                        >
                          {storm.subbasin}
                        </span>
                      </div>
                      <div style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', display: 'flex', gap: '12px' }}>
                        <span>
                          {storm.max_wind_speed_kmh ? `${storm.max_wind_speed_kmh.toFixed(0)} km/h` : 'Wind: N/A'}
                        </span>
                        <span>•</span>
                        <span>
                          {storm.min_central_pressure_hpa ? `${storm.min_central_pressure_hpa.toFixed(0)} hPa` : 'Press: N/A'}
                        </span>
                        <span>•</span>
                        <span>{storm.track_points_count} fixes</span>
                      </div>
                    </div>
                    <ChevronRight size={16} color={isSelected ? 'var(--accent-cyan)' : 'var(--text-muted)'} />
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Right: Selected Storm Detailed Records */}
        <div
          style={{
            background: 'var(--bg-card)',
            border: '1px solid var(--border-color)',
            borderRadius: '10px',
            padding: '1rem',
            display: 'flex',
            flexDirection: 'column',
            maxHeight: '620px',
            overflow: 'hidden',
          }}
        >
          {isLoadingDetail ? (
            /* Loading Skeleton for Detail Panel */
            <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem', padding: '0.5rem' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <div style={{ width: '45%', height: '26px', background: 'rgba(255, 255, 255, 0.06)', borderRadius: '6px', animation: 'pulse 1.5s infinite' }} />
                <div style={{ width: '25%', height: '22px', background: 'rgba(255, 255, 255, 0.06)', borderRadius: '4px', animation: 'pulse 1.5s infinite' }} />
              </div>
              <div style={{ width: '70%', height: '16px', background: 'rgba(255, 255, 255, 0.04)', borderRadius: '4px' }} />
              <div style={{ width: '50%', height: '14px', background: 'rgba(255, 255, 255, 0.04)', borderRadius: '4px' }} />
              <div style={{ marginTop: '0.5rem', display: 'flex', flexDirection: 'column', gap: '6px' }}>
                {[1, 2, 3, 4, 5, 6].map((i) => (
                  <div key={i} style={{ height: '32px', background: 'rgba(255, 255, 255, 0.03)', borderRadius: '4px', animation: 'pulse 1.5s infinite' }} />
                ))}
              </div>
            </div>
          ) : detailError ? (
            /* Error & Retry State */
            <div
              style={{
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                justifyContent: 'center',
                height: '300px',
                color: '#ef4444',
                textAlign: 'center',
                gap: '12px',
                padding: '1.5rem',
              }}
            >
              <AlertCircle size={32} />
              <div style={{ fontSize: '0.9rem', fontWeight: 600 }}>{detailError}</div>
              <button
                onClick={handleRetryDetail}
                style={{
                  background: 'rgba(239, 68, 68, 0.15)',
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
                <RotateCcw size={14} />
                Retry Loading Details
              </button>
            </div>
          ) : activeDetail ? (
            <div style={{ display: 'flex', flexDirection: 'column', height: '100%', overflow: 'hidden' }}>
              {/* Storm Header Info Card */}
              <div
                style={{
                  padding: '0.75rem 1rem',
                  background: 'rgba(13, 27, 46, 0.7)',
                  borderRadius: '8px',
                  border: '1px solid var(--border-color)',
                  marginBottom: '0.85rem',
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <h3 style={{ fontSize: '1.15rem', color: 'var(--accent-cyan)', fontWeight: 600 }}>
                    Cyclone {activeDetail.storm_name}
                  </h3>
                  <span
                    style={{
                      fontSize: '0.75rem',
                      fontWeight: 600,
                      padding: '2px 8px',
                      borderRadius: '4px',
                      background: 'rgba(245, 158, 11, 0.2)',
                      color: '#f59e0b',
                    }}
                  >
                    {activeDetail.peak_imd_category || 'Depression'}
                  </span>
                </div>
                <div style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', marginTop: '4px' }}>
                  <strong>ID:</strong> {activeDetail.storm_id} • <strong>Basin:</strong> {activeDetail.subbasin_name} ({activeDetail.subbasin}) • <strong>Season:</strong> {activeDetail.season}
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '6px', flexWrap: 'wrap', gap: '6px' }}>
                  <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                    <strong>Observed Period:</strong> {activeDetail.start_time} to {activeDetail.end_time}
                  </div>
                  {onNavigateToDashboard && (
                    <button
                      onClick={onNavigateToDashboard}
                      style={{
                        padding: '4px 10px',
                        borderRadius: '4px',
                        background: 'rgba(0, 210, 255, 0.15)',
                        border: '1px solid var(--accent-cyan)',
                        color: 'var(--accent-cyan)',
                        fontSize: '0.75rem',
                        fontWeight: 600,
                        cursor: 'pointer',
                        display: 'flex',
                        alignItems: 'center',
                        gap: '4px',
                      }}
                      title="View this storm on the interactive GIS map in the Dashboard"
                    >
                      <span>Plot on Map</span>
                      <ChevronRight size={14} />
                    </button>
                  )}
                </div>
              </div>

              {/* Chronological Track Points Table */}
              <div style={{ flex: 1, overflowY: 'auto' }}>
                <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.75rem', textAlign: 'left' }}>
                  <thead>
                    <tr style={{ borderBottom: '1px solid var(--border-color)', color: 'var(--text-muted)' }}>
                      <th style={{ padding: '6px 8px' }}>UTC Timestamp</th>
                      <th style={{ padding: '6px 8px' }}>Coordinates</th>
                      <th style={{ padding: '6px 8px' }}>Wind</th>
                      <th style={{ padding: '6px 8px' }}>Pressure</th>
                      <th style={{ padding: '6px 8px' }}>IMD Category</th>
                    </tr>
                  </thead>
                  <tbody>
                    {(activeDetail.track_points || []).map((pt, idx) => (
                      <tr
                        key={idx}
                        style={{
                          borderBottom: '1px solid rgba(64, 128, 200, 0.1)',
                          background: idx % 2 === 0 ? 'rgba(7, 14, 29, 0.2)' : 'transparent',
                        }}
                      >
                        <td style={{ padding: '6px 8px', fontFamily: 'var(--font-mono)', color: 'var(--text-secondary)' }}>
                          {pt.iso_time}
                        </td>
                        <td style={{ padding: '6px 8px', fontFamily: 'var(--font-mono)', color: '#00d2ff' }}>
                          {pt.latitude?.toFixed(2)}°N, {pt.longitude?.toFixed(2)}°E
                        </td>
                        <td style={{ padding: '6px 8px' }}>
                          {pt.wind_speed_kmh ? `${pt.wind_speed_kmh.toFixed(0)} km/h` : '—'}
                        </td>
                        <td style={{ padding: '6px 8px' }}>
                          {pt.central_pressure_hpa ? `${pt.central_pressure_hpa.toFixed(0)} hPa` : '—'}
                        </td>
                        <td style={{ padding: '6px 8px', color: 'var(--warning)' }}>
                          {pt.imd_category || '—'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          ) : (
            <div
              style={{
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                justifyContent: 'center',
                height: '300px',
                color: 'var(--text-muted)',
                fontSize: '0.85rem',
                textAlign: 'center',
                padding: '2rem',
              }}
            >
              <Compass size={36} color="var(--border-color)" style={{ marginBottom: '0.75rem', opacity: 0.6 }} />
              <div style={{ fontWeight: 600, color: 'var(--text-primary)', marginBottom: '4px' }}>
                Select a Historical Cyclone
              </div>
              <div style={{ maxWidth: '300px', fontSize: '0.78rem', lineHeight: 1.5 }}>
                Browse from the 14,433 authentic NOAA IBTrACS records on the left to inspect its trajectory, IMD grade, sustained wind evolution, and central pressure profile.
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

