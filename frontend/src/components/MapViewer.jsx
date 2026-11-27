import React, { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import { Sun, Moon, RotateCcw, ZoomIn, ZoomOut, Layers, Eye, EyeOff, Navigation, AlertTriangle } from 'lucide-react';

/**
 * Leaflet Map Component for Cyclone AI 2.0 Live Monitoring & Forecasting
 * Centered on the North Indian Ocean basin (Bay of Bengal & Arabian Sea).
 * Powered by public OpenStreetMap tiles (no private API key required).
 */
export default function MapViewer({
  observedTrack = [],
  forecastPoints = [],
  landfall = null,
  stormName = '',
  isLiveSystem = false,
  selectedPoint = null,
  onSelectPoint = null,
  activeStations = [],
  activeDisturbances = []
}) {
  const mapContainerRef = useRef(null);
  const mapInstanceRef = useRef(null);
  const layersGroupRef = useRef(null);
  const [isDarkTheme, setIsDarkTheme] = useState(true);

  // Layer Toggles
  const [showStations, setShowStations] = useState(true);
  const [showObserved, setShowObserved] = useState(true);
  const [showForecast, setShowForecast] = useState(true);
  const [showCones, setShowCones] = useState(true);
  const [showLandfall, setShowLandfall] = useState(true);

  // Initialize Leaflet Map
  useEffect(() => {
    if (!mapContainerRef.current) return;
    if (mapInstanceRef.current) return;

    // Centered on North Indian Ocean: Lat 15.0°N, Lon 84.0°E, zoom 5
    const map = L.map(mapContainerRef.current, {
      center: [15.0, 84.0],
      zoom: 5,
      minZoom: 3,
      maxZoom: 14,
      zoomControl: false, // Custom zoom buttons in UI
      attributionControl: true
    });

    // Public OpenStreetMap tile layer
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">OpenStreetMap</a> contributors',
      maxZoom: 19
    }).addTo(map);

    const layersGroup = L.layerGroup().addTo(map);
    layersGroupRef.current = layersGroup;
    mapInstanceRef.current = map;

    return () => {
      map.remove();
      mapInstanceRef.current = null;
    };
  }, []);

  // Ensure map resizes properly after tab switching, container mount, or window resize
  useEffect(() => {
    const handleResize = () => {
      if (mapInstanceRef.current) {
        mapInstanceRef.current.invalidateSize();
      }
    };

    window.addEventListener('resize', handleResize);
    handleResize();
    const t1 = setTimeout(handleResize, 150);
    const t2 = setTimeout(handleResize, 500);

    return () => {
      window.removeEventListener('resize', handleResize);
      clearTimeout(t1);
      clearTimeout(t2);
    };
  }, [observedTrack, forecastPoints]);

  // Update Map Layers whenever track, forecast, stations, or toggles change
  useEffect(() => {
    const map = mapInstanceRef.current;
    const group = layersGroupRef.current;
    if (!map || !group) return;

    group.clearLayers();
    const bounds = [];

    // 1. Render Live Synoptic & Marine Monitoring Stations
    if (showStations && activeStations && activeStations.length > 0) {
      activeStations.forEach((st) => {
        const vars = st.variables || {};
        const isMarine = st.category === 'marine_open_ocean' || st.state_region === 'Bay of Bengal' || st.state_region === 'Arabian Sea';
        const stColor = isMarine ? '#38bdf8' : '#00d2ff';

        const stMarker = L.circleMarker([st.latitude, st.longitude], {
          radius: isMarine ? 5 : 4,
          fillColor: stColor,
          color: '#ffffff',
          weight: 1,
          opacity: 0.9,
          fillOpacity: 0.75
        }).addTo(group);

        const stPopup = `
          <div style="font-family: sans-serif; font-size: 11px; color: #1e293b; line-height: 1.4; min-width: 190px;">
            <div style="display: flex; justify-content: space-between; align-items: center;">
              <strong style="color: #0284c7; font-size: 12px;">${st.station_name}</strong>
              <span style="font-size: 9px; background: ${isMarine ? '#e0f2fe' : '#f1f5f9'}; color: #0369a1; padding: 1px 4px; border-radius: 3px;">
                ${isMarine ? 'OPEN SEA GRID' : 'COASTAL'}
              </span>
            </div>
            <div style="font-size: 10px; color: #64748b; margin-top: 2px;">${st.sector || st.state_region || 'Monitoring Node'} (${st.latitude.toFixed(2)}°N, ${st.longitude.toFixed(2)}°E)</div>
            <hr style="margin: 4px 0; border: none; border-top: 1px solid #cbd5e1;" />
            <div><strong>Pressure:</strong> ${vars.surface_pressure_hpa ? `${vars.surface_pressure_hpa} hPa` : 'N/A'} ${vars.pressure_tendency_3h_hpa !== undefined ? `(${vars.pressure_tendency_3h_hpa > 0 ? '+' : ''}${vars.pressure_tendency_3h_hpa} /3h)` : ''}</div>
            <div><strong>10m Wind:</strong> ${vars.wind_speed_kmh ? `${vars.wind_speed_kmh} km/h (${vars.wind_speed_knots} kts)` : 'N/A'} at ${vars.wind_direction_deg || 0}°</div>
            <div><strong>Peak Gusts:</strong> ${vars.wind_gusts_kmh ? `${vars.wind_gusts_kmh} km/h` : 'N/A'}</div>
            <div><strong>Temp / RH:</strong> ${vars.temperature_c ? `${vars.temperature_c} °C` : 'N/A'} | ${vars.relative_humidity_pct ? `${vars.relative_humidity_pct}%` : 'N/A'}</div>
            <div style="margin-top: 3px; padding-top: 3px; border-top: 1px dashed #e2e8f0; color: #0f766e;">
              <strong>SST:</strong> ${vars.sea_surface_temp_c ? `${vars.sea_surface_temp_c} °C` : 'N/A'} | <strong>Wave:</strong> ${vars.wave_height_m ? `${vars.wave_height_m} m (${vars.wave_period_s || 6}s)` : 'N/A'}
            </div>
            ${vars.ocean_current_velocity_ms ? `<div style="font-size: 10px; color: #0284c7;"><strong>Current:</strong> ${vars.ocean_current_velocity_ms} m/s at ${vars.ocean_current_direction_deg || 0}°</div>` : ''}
            <div style="font-size: 9px; color: #94a3b8; margin-top: 4px;">Source: Open-Meteo Synoptic & Marine APIs</div>
          </div>
        `;
        stMarker.bindPopup(stPopup);
      });
    }

    // 2. Render Observed Track (Past Fixes)
    if (showObserved && observedTrack && observedTrack.length > 0) {
      const latLngs = observedTrack.map((pt) => [pt.latitude, pt.longitude]);
      bounds.push(...latLngs);

      // Trajectory polyline
      L.polyline(latLngs, {
        color: isLiveSystem ? '#10b981' : '#00d2ff',
        weight: 3.5,
        opacity: 0.9,
        smoothFactor: 1.0
      }).addTo(group);

      // Render observed fix markers
      observedTrack.forEach((pt, index) => {
        const isLatest = index === observedTrack.length - 1;
        const markerColor = isLatest ? (isLiveSystem ? '#ef4444' : '#00d2ff') : '#38bdf8';
        const radius = isLatest ? 8 : 5;

        let markerInstance;
        if (isLatest && isLiveSystem) {
          // Render animated radar ping on active cyclone center
          const radarIcon = L.divIcon({
            className: 'cyclone-radar-pulse',
            html: `<div class="radar-ring"></div><div class="radar-core"></div>`,
            iconSize: [24, 24],
            iconAnchor: [12, 12]
          });
          markerInstance = L.marker([pt.latitude, pt.longitude], { icon: radarIcon }).addTo(group);
        } else {
          markerInstance = L.circleMarker([pt.latitude, pt.longitude], {
            radius: radius,
            fillColor: markerColor,
            color: '#ffffff',
            weight: isLatest ? 2.5 : 1,
            opacity: 1.0,
            fillOpacity: 0.9
          }).addTo(group);
        }

        const windKmh = pt.wind_speed_kmh ? `${pt.wind_speed_kmh.toFixed(0)} km/h` : 'N/A';
        const windKts = pt.wind_speed_knots ? `${pt.wind_speed_knots.toFixed(0)} kts` : 'N/A';
        const pressure = pt.central_pressure_hpa ? `${pt.central_pressure_hpa.toFixed(0)} hPa` : 'N/A';
        const category = pt.imd_category || 'Tropical Cyclone Fix';
        const latStr = pt.latitude !== undefined && pt.latitude !== null ? `${pt.latitude.toFixed(2)}°N` : 'N/A';
        const lonStr = pt.longitude !== undefined && pt.longitude !== null ? `${pt.longitude.toFixed(2)}°E` : 'N/A';

        const popupContent = `
          <div style="font-family: sans-serif; font-size: 12px; color: #1e293b; line-height: 1.4; min-width: 170px;">
            <div style="display: flex; justify-content: space-between; align-items: center;">
              <strong style="color: #0369a1; font-size: 13px;">${stormName || 'Cyclone Fix'}</strong>
              ${isLatest ? `<span style="background: ${isLiveSystem ? '#10b981' : '#0284c7'}; color: white; padding: 1px 5px; border-radius: 4px; font-size: 10px; font-weight: 600;">${isLiveSystem ? 'CURRENT CENTER' : 'LATEST OBS'}</span>` : ''}
            </div>
            <hr style="margin: 4px 0; border: none; border-top: 1px solid #cbd5e1;" />
            <div><strong>Observed Time:</strong> ${pt.iso_time || 'Current UTC'}</div>
            <div><strong>Position:</strong> ${latStr}, ${lonStr}</div>
            <div><strong>Wind Speed:</strong> ${windKmh} (${windKts})</div>
            <div><strong>Central Pressure:</strong> ${pressure}</div>
            <div><strong>IMD Category:</strong> <span style="color: #b45309; font-weight: 600;">${category}</span></div>
            ${pt.dist2land_km !== null && pt.dist2land_km !== undefined ? `<div><strong>Distance to Coast:</strong> ${pt.dist2land_km.toFixed(0)} km</div>` : ''}
          </div>
        `;
        if (markerInstance) {
          markerInstance.bindPopup(popupContent);

          if (onSelectPoint) {
            markerInstance.on('click', () => onSelectPoint(pt));
          }
        }
      });

      // Directional arrow vector at current center
      if (observedTrack.length >= 2) {
        const last = observedTrack[observedTrack.length - 1];
        const prev = observedTrack[observedTrack.length - 2];
        const dLat = last.latitude - prev.latitude;
        const dLon = last.longitude - prev.longitude;
        const angle = Math.atan2(dLat, dLon) * (180 / Math.PI);

        // Arrow head vector offset (0.4 degrees in heading direction)
        const rad = angle * (Math.PI / 180);
        const arrowHead = [last.latitude + 0.4 * Math.sin(rad), last.longitude + 0.4 * Math.cos(rad)];

        L.polyline([[last.latitude, last.longitude], arrowHead], {
          color: '#ffffff',
          weight: 2.5,
          opacity: 0.95
        }).addTo(group);
      }
    }

    // 3. Render Multi-Horizon Forecast Projections (+6h, +12h, +24h, +48h, +72h)
    if (showForecast && forecastPoints && forecastPoints.length > 0) {
      const forecastLatLngs = [];
      if (observedTrack && observedTrack.length > 0) {
        const lastObs = observedTrack[observedTrack.length - 1];
        forecastLatLngs.push([lastObs.latitude, lastObs.longitude]);
      }
      forecastPoints.forEach((fp) => forecastLatLngs.push([fp.latitude, fp.longitude]));
      bounds.push(...forecastLatLngs);

      // Uncertainty Dispersion Circles and Continuous Cone Polygon
      if (showCones && forecastPoints.length > 0) {
        const leftSide = [];
        const rightSide = [];
        const allTrack = (observedTrack && observedTrack.length > 0)
          ? [observedTrack[observedTrack.length - 1], ...forecastPoints]
          : forecastPoints;

        for (let i = 0; i < forecastPoints.length; i++) {
          const fp = forecastPoints[i];
          const prev = i === 0 ? allTrack[0] : forecastPoints[i - 1];
          const dLat = fp.latitude - prev.latitude;
          const dLon = (fp.longitude - prev.longitude) * Math.cos((fp.latitude * Math.PI) / 180);
          const heading = Math.atan2(dLon, dLat);
          const perpLeft = heading - Math.PI / 2;
          const perpRight = heading + Math.PI / 2;

          const rKm = fp.uncertainty_radius_km || (40 * (i + 1));
          const rLat = rKm / 111.0;
          const rLon = rKm / (111.0 * Math.cos((fp.latitude * Math.PI) / 180));

          leftSide.push([fp.latitude + rLat * Math.cos(perpLeft), fp.longitude + rLon * Math.sin(perpLeft)]);
          rightSide.push([fp.latitude + rLat * Math.cos(perpRight), fp.longitude + rLon * Math.sin(perpRight)]);

          // Concentric circular dispersion zone
          L.circle([fp.latitude, fp.longitude], {
            radius: rKm * 1000,
            color: '#f59e0b',
            fillColor: '#fef3c7',
            weight: 1.2,
            dashArray: '4, 4',
            opacity: 0.7,
            fillOpacity: 0.08
          }).addTo(group);
        }

        // Form closed uncertainty polygon
        const basePt = (observedTrack && observedTrack.length > 0)
          ? [observedTrack[observedTrack.length - 1].latitude, observedTrack[observedTrack.length - 1].longitude]
          : [forecastPoints[0].latitude, forecastPoints[0].longitude];

        const conePolygon = [basePt, ...leftSide, ...rightSide.reverse(), basePt];
        L.polygon(conePolygon, {
          color: '#f59e0b',
          fillColor: '#fbbf24',
          fillOpacity: 0.16,
          weight: 1.5,
          dashArray: '5, 5'
        }).addTo(group);
      }

      // Dashed forecast trajectory polyline
      L.polyline(forecastLatLngs, {
        color: '#f59e0b',
        weight: 3.5,
        dashArray: '6, 6',
        opacity: 0.95
      }).addTo(group);

      // Forecast point markers with rich meteorological popups
      forecastPoints.forEach((fp) => {
        const marker = L.circleMarker([fp.latitude, fp.longitude], {
          radius: 7,
          fillColor: '#f59e0b',
          color: '#ffffff',
          weight: 2,
          opacity: 1.0,
          fillOpacity: 0.95
        }).addTo(group);

        const wKts = fp.wind_speed_knots !== undefined && fp.wind_speed_knots !== null ? `${fp.wind_speed_knots.toFixed(1)} kts` : 'N/A';
        const wKmh = fp.wind_speed_kmh !== undefined && fp.wind_speed_kmh !== null ? `${fp.wind_speed_kmh.toFixed(1)} km/h` : 'N/A';
        const prHpa = fp.central_pressure_hpa !== undefined && fp.central_pressure_hpa !== null ? `${fp.central_pressure_hpa.toFixed(1)} hPa` : 'N/A';
        const imdCat = fp.imd_category || 'Projected Intensity';
        const uncRadius = fp.uncertainty_radius_km ? `±${fp.uncertainty_radius_km} km` : 'Standard Error';
        const transSpeed = fp.translation_speed_kmh ? `${fp.translation_speed_kmh.toFixed(1)} km/h` : 'N/A';
        const heading = fp.movement_direction_deg ? `${fp.movement_direction_deg.toFixed(0)}°` : 'N/A';

        const popupContent = `
          <div style="font-family: sans-serif; font-size: 12px; color: #1e293b; line-height: 1.4; min-width: 195px;">
            <div style="display: flex; justify-content: space-between; align-items: center;">
              <strong style="color: #d97706; font-size: 13px;">+${fp.lead_hours}h Projection</strong>
              <span style="background: #fef3c7; color: #92400e; padding: 1px 5px; border-radius: 4px; font-size: 10px; font-weight: 700;">AI ENSEMBLE</span>
            </div>
            <hr style="margin: 4px 0; border: none; border-top: 1px solid #cbd5e1;" />
            <div><strong>Forecast Target Time:</strong> ${fp.forecast_time}</div>
            <div><strong>Predicted Coordinates:</strong> ${fp.latitude.toFixed(2)}°N, ${fp.longitude.toFixed(2)}°E</div>
            <div><strong>Sustained Wind:</strong> ${wKts} (${wKmh})</div>
            <div><strong>Central Pressure:</strong> ${prHpa}</div>
            <div><strong>IMD Classification:</strong> <span style="color: #b45309; font-weight: 700;">${imdCat}</span></div>
            <div><strong>Translation Velocity:</strong> ${transSpeed} at ${heading}</div>
            <div><strong>Cone Uncertainty Radius:</strong> <span style="color: #d97706; font-weight: 600;">${uncRadius}</span></div>
            <div style="margin-top: 4px; padding-top: 3px; border-top: 1px dashed #e2e8f0; font-size: 9px; color: #64748b;">
              Source: Model B (Multi-Lead Intensity) + Model C (TrackGRUNet)
            </div>
          </div>
        `;
        marker.bindPopup(popupContent);
      });
    }

    // 4. Render Landfall Intersection Pin (if expected)
    if (showLandfall && landfall && landfall.landfall_expected && landfall.estimated_coordinates) {
      const coords = [landfall.estimated_coordinates.latitude, landfall.estimated_coordinates.longitude];
      bounds.push(coords);

      const landfallMarker = L.circleMarker(coords, {
        radius: 10,
        fillColor: '#ef4444',
        color: '#ffffff',
        weight: 2.5,
        opacity: 1.0,
        fillOpacity: 0.95
      }).addTo(group);

      const landfallPopup = `
        <div style="font-family: sans-serif; font-size: 12px; color: #1e293b; line-height: 1.4;">
          <div style="display: flex; align-items: center; gap: 5px;">
            <strong style="color: #b91c1c; font-size: 13px;">Potential Coastal Landfall</strong>
          </div>
          <hr style="margin: 4px 0; border: none; border-top: 1px solid #cbd5e1;" />
          <div><strong>Coastal Sector:</strong> ${landfall.coastal_sector || 'Unknown'}</div>
          <div><strong>Expected Window:</strong> ${landfall.arrival_window || 'N/A'}</div>
          <div><strong>Intersection Coords:</strong> ${coords[0].toFixed(2)}°N, ${coords[1].toFixed(2)}°E</div>
          <div style="font-size: 10px; color: #b91c1c; margin-top: 4px;"><strong>Statutory Notice:</strong> Research estimate (SIH26070). Consult IMD for official alerts.</div>
        </div>
      `;
      landfallMarker.bindPopup(landfallPopup);
    }

    // 5. Fit bounds to active storm, or reset to North Indian Ocean basin view
    if (bounds.length > 0) {
      map.fitBounds(bounds, { padding: [45, 45], maxZoom: 8 });
    } else {
      map.setView([15.0, 84.0], 5);
    }

    // Invalidate size to guarantee crisp rendering
    const sizeTimer = setTimeout(() => {
      if (mapInstanceRef.current) {
        mapInstanceRef.current.invalidateSize();
      }
    }, 150);

    return () => clearTimeout(sizeTimer);
  }, [
    observedTrack,
    forecastPoints,
    landfall,
    stormName,
    isLiveSystem,
    onSelectPoint,
    activeStations,
    activeDisturbances,
    showStations,
    showObserved,
    showForecast,
    showCones,
    showLandfall
  ]);

  const resetView = () => {
    if (mapInstanceRef.current) {
      mapInstanceRef.current.setView([15.0, 84.0], 5);
      mapInstanceRef.current.invalidateSize();
    }
  };

  const zoomIn = () => {
    if (mapInstanceRef.current) mapInstanceRef.current.zoomIn();
  };

  const zoomOut = () => {
    if (mapInstanceRef.current) mapInstanceRef.current.zoomOut();
  };

  return (
    <div
      className={`map-view-wrapper ${isDarkTheme ? 'dark-map-tiles' : 'standard-map-tiles'}`}
      style={{
        position: 'relative',
        width: '100%',
        height: '100%',
        minHeight: '480px',
        borderRadius: '10px',
        overflow: 'hidden',
        background: '#070e1d'
      }}
    >
      <div ref={mapContainerRef} style={{ width: '100%', height: '100%', minHeight: '480px' }} />

      {/* Top Left: Layer Toggles Pill Bar */}
      <div
        style={{
          position: 'absolute',
          top: '12px',
          left: '12px',
          zIndex: 1000,
          background: 'rgba(7, 14, 29, 0.90)',
          backdropFilter: 'blur(8px)',
          border: '1px solid rgba(64, 128, 200, 0.35)',
          borderRadius: '8px',
          padding: '4px 8px',
          display: 'flex',
          alignItems: 'center',
          gap: '6px',
          boxShadow: '0 4px 12px rgba(0, 0, 0, 0.45)',
          fontSize: '11px'
        }}
      >
        <span style={{ color: 'var(--text-muted)', fontWeight: 600, display: 'flex', alignItems: 'center', gap: '4px', marginRight: '4px' }}>
          <Layers size={13} color="var(--accent-cyan)" /> Layers:
        </span>

        <button
          onClick={() => setShowStations(!showStations)}
          style={{
            padding: '3px 7px',
            borderRadius: '5px',
            background: showStations ? 'rgba(56, 189, 248, 0.22)' : 'transparent',
            border: `1px solid ${showStations ? '#38bdf8' : 'rgba(100, 116, 139, 0.3)'}`,
            color: showStations ? '#38bdf8' : '#64748b',
            cursor: 'pointer',
            fontSize: '10px',
            fontWeight: 600
          }}
          title="Toggle synoptic & marine monitoring stations"
        >
          Stations
        </button>

        <button
          onClick={() => setShowObserved(!showObserved)}
          style={{
            padding: '3px 7px',
            borderRadius: '5px',
            background: showObserved ? 'rgba(0, 210, 255, 0.22)' : 'transparent',
            border: `1px solid ${showObserved ? '#00d2ff' : 'rgba(100, 116, 139, 0.3)'}`,
            color: showObserved ? '#00d2ff' : '#64748b',
            cursor: 'pointer',
            fontSize: '10px',
            fontWeight: 600
          }}
          title="Toggle observed track positions"
        >
          Observed
        </button>

        <button
          onClick={() => setShowForecast(!showForecast)}
          style={{
            padding: '3px 7px',
            borderRadius: '5px',
            background: showForecast ? 'rgba(245, 158, 11, 0.22)' : 'transparent',
            border: `1px solid ${showForecast ? '#f59e0b' : 'rgba(100, 116, 139, 0.3)'}`,
            color: showForecast ? '#f59e0b' : '#64748b',
            cursor: 'pointer',
            fontSize: '10px',
            fontWeight: 600
          }}
          title="Toggle multi-horizon forecast trajectory"
        >
          Forecast
        </button>

        <button
          onClick={() => setShowCones(!showCones)}
          style={{
            padding: '3px 7px',
            borderRadius: '5px',
            background: showCones ? 'rgba(254, 243, 199, 0.25)' : 'transparent',
            border: `1px solid ${showCones ? '#fbbf24' : 'rgba(100, 116, 139, 0.3)'}`,
            color: showCones ? '#fbbf24' : '#64748b',
            cursor: 'pointer',
            fontSize: '10px',
            fontWeight: 600
          }}
          title="Toggle forecast uncertainty dispersion cone"
        >
          Cone
        </button>

        {landfall && landfall.landfall_expected && (
          <button
            onClick={() => setShowLandfall(!showLandfall)}
            style={{
              padding: '3px 7px',
              borderRadius: '5px',
              background: showLandfall ? 'rgba(239, 68, 68, 0.22)' : 'transparent',
              border: `1px solid ${showLandfall ? '#ef4444' : 'rgba(100, 116, 139, 0.3)'}`,
              color: showLandfall ? '#ef4444' : '#64748b',
              cursor: 'pointer',
              fontSize: '10px',
              fontWeight: 600
            }}
            title="Toggle potential landfall intersection marker"
          >
            Landfall
          </button>
        )}
      </div>

      {/* Top Right: Zoom, Basemap, & Reset Controls */}
      <div
        style={{
          position: 'absolute',
          top: '12px',
          right: '12px',
          zIndex: 1000,
          display: 'flex',
          gap: '6px'
        }}
      >
        {/* Zoom In */}
        <button
          onClick={zoomIn}
          style={{
            background: 'rgba(15, 30, 54, 0.92)',
            backdropFilter: 'blur(6px)',
            border: '1px solid rgba(64, 128, 200, 0.4)',
            color: '#f0f6fc',
            width: '28px',
            height: '28px',
            borderRadius: '6px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            cursor: 'pointer'
          }}
          title="Zoom in"
          aria-label="Zoom in"
        >
          <ZoomIn size={14} color="#00d2ff" />
        </button>

        {/* Zoom Out */}
        <button
          onClick={zoomOut}
          style={{
            background: 'rgba(15, 30, 54, 0.92)',
            backdropFilter: 'blur(6px)',
            border: '1px solid rgba(64, 128, 200, 0.4)',
            color: '#f0f6fc',
            width: '28px',
            height: '28px',
            borderRadius: '6px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            cursor: 'pointer'
          }}
          title="Zoom out"
          aria-label="Zoom out"
        >
          <ZoomOut size={14} color="#00d2ff" />
        </button>

        {/* Dark / Daylight Basemap Toggle */}
        <button
          onClick={() => setIsDarkTheme(!isDarkTheme)}
          style={{
            background: 'rgba(15, 30, 54, 0.92)',
            backdropFilter: 'blur(6px)',
            border: '1px solid rgba(64, 128, 200, 0.4)',
            color: '#f0f6fc',
            padding: '4px 8px',
            borderRadius: '6px',
            fontSize: '11px',
            fontWeight: 500,
            display: 'flex',
            alignItems: 'center',
            gap: '5px',
            cursor: 'pointer'
          }}
          title={isDarkTheme ? 'Switch to Daylight OpenStreetMap' : 'Switch to Dark Oceanic Map'}
          aria-label="Toggle map basemap theme"
        >
          {isDarkTheme ? <Sun size={13} color="#f59e0b" /> : <Moon size={13} color="#00d2ff" />}
          <span>{isDarkTheme ? 'Daylight' : 'Dark'}</span>
        </button>

        {/* Reset Basin View Button */}
        <button
          onClick={resetView}
          style={{
            background: 'rgba(15, 30, 54, 0.92)',
            backdropFilter: 'blur(6px)',
            border: '1px solid rgba(64, 128, 200, 0.4)',
            color: '#f0f6fc',
            padding: '4px 8px',
            borderRadius: '6px',
            fontSize: '11px',
            fontWeight: 500,
            display: 'flex',
            alignItems: 'center',
            gap: '5px',
            cursor: 'pointer'
          }}
          title="Reset to North Indian Ocean basin view (15°N, 84°E)"
          aria-label="Reset map view"
        >
          <RotateCcw size={12} color="#00d2ff" />
          <span>Reset</span>
        </button>
      </div>

      {/* Bottom Left: Comprehensive Meteorological Map Legend */}
      <div
        style={{
          position: 'absolute',
          bottom: '12px',
          left: '12px',
          zIndex: 1000,
          background: 'rgba(7, 14, 29, 0.92)',
          backdropFilter: 'blur(8px)',
          border: '1px solid rgba(64, 128, 200, 0.35)',
          borderRadius: '8px',
          padding: '8px 12px',
          fontSize: '11px',
          color: '#e2e8f0',
          display: 'flex',
          flexDirection: 'column',
          gap: '5px',
          boxShadow: '0 4px 12px rgba(0, 0, 0, 0.5)'
        }}
      >
        <div style={{ fontWeight: 700, color: '#00d2ff', fontSize: '11px', textTransform: 'uppercase', letterSpacing: '0.5px' }}>
          Map Legend
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <span style={{ width: '9px', height: '9px', borderRadius: '50%', background: '#38bdf8', display: 'inline-block' }} />
          <span>Live Synoptic &amp; Marine Buoy Nodes</span>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <span style={{ width: '9px', height: '9px', borderRadius: '50%', background: isLiveSystem ? '#10b981' : '#00d2ff', display: 'inline-block' }} />
          <span>Observed Track Positions</span>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <span style={{ width: '12px', height: '12px', borderRadius: '50%', background: isLiveSystem ? '#10b981' : '#0284c7', border: '2px solid #ffffff', display: 'inline-block' }} />
          <span>{isLiveSystem ? 'Live Cyclone Center' : 'Latest Historical Fix'}</span>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <span style={{ width: '9px', height: '9px', borderRadius: '50%', background: '#f59e0b', display: 'inline-block' }} />
          <span>+6h to +72h AI Projections</span>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <span style={{ width: '10px', height: '10px', borderRadius: '50%', border: '1.5px dashed #f59e0b', background: 'rgba(254, 243, 199, 0.3)', display: 'inline-block' }} />
          <span>Uncertainty Dispersion Cone</span>
        </div>
        {landfall && landfall.landfall_expected && (
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <span style={{ width: '9px', height: '9px', borderRadius: '50%', background: '#ef4444', display: 'inline-block' }} />
            <span>Estimated Coastal Landfall</span>
          </div>
        )}
      </div>

      {/* Compact Unobtrusive Basin Status Pill */}
      {(!observedTrack || observedTrack.length === 0) && (!forecastPoints || forecastPoints.length === 0) && (
        <div
          style={{
            position: 'absolute',
            top: '12px',
            left: '50%',
            transform: 'translateX(-50%)',
            zIndex: 999,
            background: 'rgba(7, 14, 29, 0.88)',
            backdropFilter: 'blur(8px)',
            border: '1px solid rgba(64, 128, 200, 0.35)',
            borderRadius: '20px',
            padding: '5px 14px',
            display: 'flex',
            alignItems: 'center',
            gap: '8px',
            color: '#e2e8f0',
            fontSize: '11px',
            boxShadow: '0 2px 8px rgba(0, 0, 0, 0.4)',
            pointerEvents: 'none',
            maxWidth: '90%',
            whiteSpace: 'nowrap'
          }}
        >
          <span style={{ width: '7px', height: '7px', borderRadius: '50%', background: '#10b981', display: 'inline-block', flexShrink: 0 }} />
          <strong style={{ color: '#00d2ff', fontWeight: 600 }}>Basin Monitoring Mode:</strong>
          <span style={{ color: '#94a3b8' }}>18 synoptic nodes active • No active storm track</span>
        </div>
      )}
    </div>
  );
}
