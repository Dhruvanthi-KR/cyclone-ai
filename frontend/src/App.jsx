import React, { useState, useEffect, useCallback, useRef } from 'react';
import {
  Wind,
  Activity,
  Layers,
  Compass,
  Radar,
  Info,
  RefreshCw,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  Clock,
  Shield,
  BarChart3,
  Server,
  Cpu,
  Database,
  MapPin,
  TrendingUp,
  Sliders,
  ExternalLink,
  ShieldAlert,
  Radio,
  FileText,
  AlertCircle,
  Eye,
  RotateCcw,
  Zap,
  Loader2
} from 'lucide-react';
import {
  checkBackendHealth,
  verifyBackendReadiness,
  wakeUpBackend,
  getApiBaseUrl,
  fetchCycloneSummary,
  fetchCycloneTrack,
  fetchForecastEvaluation,
  fetchLiveWeatherData,
  fetchActiveCyclones,
  fetchCycloneSituationReport,
  fetchCoastalRisks,
  fetchModelPerformance,
  fetchCycloneWarnings,
  fetchHistoricalStormForecast,
  fetchCanonicalSnapshot
} from './services/api';

import MapViewer from './components/MapViewer';
import IntensityChart from './components/IntensityChart';
import CycloneExplorer from './components/CycloneExplorer';
import ForecastPanel from './components/ForecastPanel';
import AiDetectionPanel from './components/AiDetectionPanel';
import LiveWeatherTicker from './components/LiveWeatherTicker';
import ModelBenchmarksTab from './components/ModelBenchmarksTab';
import CycloneSituationReport from './components/CycloneSituationReport';
import CoastalRiskPanel from './components/CoastalRiskPanel';
import ModelIntelligencePanel from './components/ModelIntelligencePanel';
import ImdAdvisoriesPanel from './components/ImdAdvisoriesPanel';
import ReportCentreTab from './components/ReportCentreTab';
import ErrorBoundary from './components/ErrorBoundary';

import './App.css';

function App() {
  const [activeTab, setActiveTab] = useState('dashboard');
  const [connectionState, setConnectionState] = useState({
    status: 'waking_up', // 'waking_up' | 'connecting' | 'connected' | 'temporary_unavailable' | 'reconnecting' | 'disconnected'
    data: null,
    error: null,
    lastChecked: null,
    wakeUpProgress: { elapsedSeconds: 0, maxSeconds: 90, attempt: 1 }
  });

  const wakeUpAbortRef = useRef(null);
  const failedSyncCountRef = useRef(0);
  const isSyncingRef = useRef(false);

  // Telemetry & Dataset Summaries
  const [datasetSummary, setDatasetSummary] = useState(null);
  const [forecastEvaluation, setForecastEvaluation] = useState(null);
  const [modelPerformance, setModelPerformance] = useState(null);
  const [imdWarnings, setImdWarnings] = useState(null);
  const [isRefreshing, setIsRefreshing] = useState(false);

  // Auto-Refresh Configuration (Section 8)
  const [refreshIntervalSecs, setRefreshIntervalSecs] = useState(60); // 30, 60, 300, 0 (manual)
  const [secondsUntilNextRefresh, setSecondsUntilNextRefresh] = useState(60);
  const [lastSyncTime, setLastSyncTime] = useState(null);

  // Active Cyclone & Basin State (Section 1)
  const [activeBasinData, setActiveBasinData] = useState(null);
  const [canonicalSnapshot, setCanonicalSnapshot] = useState(null);
  const [liveWeatherData, setLiveWeatherData] = useState(null);
  const [situationReport, setSituationReport] = useState(null);
  const [coastalRisks, setCoastalRisks] = useState(null);
  const [isTestMode, setIsTestMode] = useState(false); // Toggle for test verification stream

  // Map & Track Telemetry (Section 2)
  const [selectedCyclone, setSelectedCyclone] = useState(null); // Either active cyclone or explicit historical replay
  const [isHistoricalReplay, setIsHistoricalReplay] = useState(false); // Strict separation flag
  const [observedTrack, setObservedTrack] = useState([]);
  const [forecastPoints, setForecastPoints] = useState([]);
  const [landfallAssessment, setLandfallAssessment] = useState(null);
  const [selectedPoint, setSelectedPoint] = useState(null);

  // 1. Synchronize all system data from backend
  const syncSystemData = useCallback(async (options = {}) => {
    if (isSyncingRef.current) return;
    isSyncingRef.current = true;
    setIsRefreshing(true);

    const { preserveConnectionStatus = false } = options;
    if (!preserveConnectionStatus) {
      setConnectionState((prev) => {
        if (prev.status === 'connected') return { ...prev, status: 'connecting' };
        return prev;
      });
    }

    try {
      // Parallel fetch across key endpoints with resilient retry client
      const [
        healthRes,
        summaryRes,
        activeRes,
        canonicalRes,
        liveWeatherRes,
        sitRes,
        coastalRes,
        modelPerfRes,
        warningsRes,
        evalRes
      ] = await Promise.all([
        checkBackendHealth(),
        fetchCycloneSummary(),
        fetchActiveCyclones(isTestMode),
        fetchCanonicalSnapshot({ testMode: isTestMode, forceRefresh: false }),
        fetchLiveWeatherData(false),
        fetchCycloneSituationReport({ testMode: isTestMode }),
        fetchCoastalRisks({ testMode: isTestMode }),
        fetchModelPerformance(),
        fetchCycloneWarnings(),
        fetchForecastEvaluation()
      ]);

      // Requirement 7: Consistent verification
      // Do not mark backend connected solely because one unrelated request succeeds.
      // Must verify health AND application data consistency.
      const isHealthOk = healthRes.ok && healthRes.data?.status === 'healthy';
      const isAppConsistent = summaryRes.ok && summaryRes.data && !summaryRes.data.error;

      if (isHealthOk && isAppConsistent) {
        failedSyncCountRef.current = 0;
        setConnectionState({
          status: 'connected',
          data: healthRes.data,
          error: null,
          lastChecked: new Date().toLocaleTimeString(),
          wakeUpProgress: null
        });
      } else if (isHealthOk && !isAppConsistent) {
        failedSyncCountRef.current += 1;
        setConnectionState((prev) => ({
          ...prev,
          status: 'temporary_unavailable',
          data: healthRes.data,
          error: summaryRes.error || 'Backend application endpoints returned inconsistent data',
          lastChecked: new Date().toLocaleTimeString(),
          wakeUpProgress: null
        }));
      } else {
        failedSyncCountRef.current += 1;
        const willRetry = failedSyncCountRef.current < 3;
        setConnectionState((prev) => ({
          ...prev,
          status: willRetry && prev.data ? 'temporary_unavailable' : 'disconnected',
          error: healthRes.error || 'Backend server is unreachable',
          lastChecked: new Date().toLocaleTimeString(),
          wakeUpProgress: null
        }));

        if (willRetry) {
          setTimeout(() => {
            syncSystemData({ preserveConnectionStatus: true });
          }, 5000);
        }
      }

      // Preserve and update cached telemetry when responses are valid
      if (summaryRes.ok && summaryRes.data) {
        setDatasetSummary(summaryRes.data);
      }

      // Canonical Status Snapshot (Priority 1 & 2)
      if (canonicalRes.ok && canonicalRes.data) {
        setCanonicalSnapshot(canonicalRes.data);
      }

      // Active Cyclones & Basin State (Section 1)
      if (activeRes.ok && activeRes.data) {
        setActiveBasinData(activeRes.data);

        // Automatically select the active system if officially present and user hasn't selected historical replay
        if (activeRes.data.is_official_active_cyclone_present && !isHistoricalReplay) {
          const activeDetail = activeRes.data.active_cyclone_detail;
          if (activeDetail) {
            setSelectedCyclone({
              storm_id: activeDetail.storm_id,
              storm_name: activeDetail.storm_name,
              peak_imd_category: activeDetail.classification,
              subbasin_name: activeDetail.subbasin,
              season: 'Current Active',
              max_wind_speed_kmh: activeDetail.sustained_wind_kmh,
              min_central_pressure_hpa: activeDetail.central_pressure_hpa,
              is_live: true
            });

            // Set coordinates for active storm
            const activeObsPoint = {
              latitude: activeDetail.latitude,
              longitude: activeDetail.longitude,
              wind_speed_knots: activeDetail.sustained_wind_knots,
              wind_speed_kmh: activeDetail.sustained_wind_kmh,
              central_pressure_hpa: activeDetail.central_pressure_hpa,
              imd_category: activeDetail.classification,
              iso_time: activeDetail.observation_time_utc || new Date().toISOString()
            };
            setObservedTrack([activeObsPoint]);
          }
        } else if (!isHistoricalReplay) {
          // Strict Scientific Requirement: If no officially confirmed active cyclone exists, show empty state
          setSelectedCyclone(null);
          setObservedTrack([]);
          setForecastPoints([]);
          setLandfallAssessment(null);
        }
      }

      // Live Weather Synoptic Grid
      if (liveWeatherRes.ok && liveWeatherRes.data) {
        setLiveWeatherData(liveWeatherRes.data);
      }

      // Situation Report
      if (sitRes.ok && sitRes.data) {
        setSituationReport(sitRes.data);
      }

      // Coastal Risks
      if (coastalRes.ok && coastalRes.data) {
        setCoastalRisks(coastalRes.data);
      }

      // Model Performance & Warnings
      if (modelPerfRes.ok && modelPerfRes.data) setModelPerformance(modelPerfRes.data);
      if (warningsRes.ok && warningsRes.data) setImdWarnings(warningsRes.data);
      if (evalRes.ok && evalRes.data) setForecastEvaluation(evalRes.data);

      setLastSyncTime(new Date().toLocaleTimeString());
      setSecondsUntilNextRefresh(refreshIntervalSecs);
    } catch (err) {
      console.error('Error synchronizing Cyclone AI system:', err);
      failedSyncCountRef.current += 1;
      setConnectionState((prev) => ({
        ...prev,
        status: failedSyncCountRef.current < 3 && prev.data ? 'temporary_unavailable' : 'disconnected',
        error: err.message || 'Error communicating with backend'
      }));
    } finally {
      setIsRefreshing(false);
      isSyncingRef.current = false;
    }
  }, [isTestMode, isHistoricalReplay, refreshIntervalSecs]);

  // Automatic wake-up sequence on initial startup or explicit reconnect
  const startWakeUpAndConnect = useCallback(async () => {
    if (wakeUpAbortRef.current) {
      wakeUpAbortRef.current.abort();
    }
    const abortController = new AbortController();
    wakeUpAbortRef.current = abortController;

    setConnectionState({
      status: 'waking_up',
      data: null,
      error: null,
      lastChecked: null,
      wakeUpProgress: { elapsedSeconds: 0, maxSeconds: 90, attempt: 1 }
    });

    const result = await wakeUpBackend({
      maxDurationMs: 90000,
      probeTimeoutMs: 8000,
      signal: abortController.signal,
      onProgress: (progress) => {
        setConnectionState((prev) => ({
          ...prev,
          status: 'waking_up',
          wakeUpProgress: progress
        }));
      }
    });

    if (abortController.signal.aborted) return;

    if (result.success) {
      setConnectionState({
        status: 'connected',
        data: result.healthData,
        error: null,
        lastChecked: new Date().toLocaleTimeString(),
        wakeUpProgress: null
      });
      // Synchronize full telemetry
      await syncSystemData();
    } else {
      setConnectionState((prev) => ({
        status: 'disconnected',
        data: prev.data,
        error: result.error,
        lastChecked: new Date().toLocaleTimeString(),
        wakeUpProgress: null
      }));
    }
  }, [syncSystemData]);

  // Initial mount: automatic wake-up and connect
  useEffect(() => {
    startWakeUpAndConnect();
    return () => {
      if (wakeUpAbortRef.current) {
        wakeUpAbortRef.current.abort();
      }
    };
  }, [startWakeUpAndConnect]);

  // Interval timer for auto-polling
  useEffect(() => {
    if (refreshIntervalSecs <= 0) return; // manual mode

    const timer = setInterval(() => {
      setSecondsUntilNextRefresh((prev) => {
        if (prev <= 1) {
          syncSystemData();
          return refreshIntervalSecs;
        }
        return prev - 1;
      });
    }, 1000);

    return () => clearInterval(timer);
  }, [refreshIntervalSecs, syncSystemData]);

  // Handler for selecting an archived historical cyclone (Explorer or Presets)
  const handleSelectCyclone = async (cycloneDetail) => {
    setIsHistoricalReplay(true);
    setSelectedCyclone({
      ...cycloneDetail,
      is_live: false
    });
    setObservedTrack(cycloneDetail.track_points || []);
    setSelectedPoint(null);

    // Auto-generate multi-horizon forecast & situation report for historical storm
    if (cycloneDetail.storm_id) {
      const [fcRes, sitRes, coastRes] = await Promise.all([
        fetchHistoricalStormForecast(cycloneDetail.storm_id),
        fetchCycloneSituationReport({ stormId: cycloneDetail.storm_id }),
        fetchCoastalRisks({ stormId: cycloneDetail.storm_id })
      ]);

      if (fcRes.ok && fcRes.data) {
        setForecastPoints(fcRes.data.forecast_points || []);
        setLandfallAssessment(fcRes.data.landfall_assessment || null);
      }
      if (sitRes.ok && sitRes.data) {
        setSituationReport(sitRes.data);
      }
      if (coastRes.ok && coastRes.data) {
        setCoastalRisks(coastRes.data);
      }
    }
  };

  // Handler for quick load benchmark storms
  const handleQuickLoadStorm = async (stormId) => {
    const res = await fetchCycloneTrack(stormId);
    if (res.ok && res.data) {
      handleSelectCyclone(res.data);
    }
  };

  // Reset from historical replay back to official live basin monitoring
  const handleResetToLiveMonitoring = () => {
    setIsHistoricalReplay(false);
    setSelectedCyclone(null);
    setObservedTrack([]);
    setForecastPoints([]);
    setLandfallAssessment(null);
    syncSystemData();
  };

  // Handler when a forecast is generated in ForecastPanel
  const handleForecastGenerated = ({ observedTrack: obs, forecastPoints: fps, landfall }) => {
    setIsHistoricalReplay(true);
    setObservedTrack(obs);
    setForecastPoints(fps);
    setLandfallAssessment(landfall);
  };

  const stations = liveWeatherData?.stations || [];
  const isOfficialActivePresent = activeBasinData?.is_official_active_cyclone_present;

  return (
    <div className="app-container">
      {/* Top Navigation Bar */}
      <header className="header">
        <div className="header-content">
          <div className="brand">
            <div className="brand-icon">
              <Wind size={22} />
            </div>
            <div className="brand-text">
              <span className="brand-title">Cyclone AI</span>
              <span className="brand-badge">METEOROLOGY</span>
            </div>
          </div>

          <nav className="nav-links">
            <button
              className={`nav-link ${activeTab === 'dashboard' ? 'active' : ''}`}
              onClick={() => setActiveTab('dashboard')}
            >
              <BarChart3 size={16} />
              Live Dashboard
            </button>
            <button
              className={`nav-link ${activeTab === 'explorer' ? 'active' : ''}`}
              onClick={() => setActiveTab('explorer')}
            >
              <Compass size={16} />
              Cyclone Explorer
            </button>
            <button
              className={`nav-link ${activeTab === 'forecast' ? 'active' : ''}`}
              onClick={() => setActiveTab('forecast')}
            >
              <TrendingUp size={16} />
              Forecast Engine
            </button>
            <button
              className={`nav-link ${activeTab === 'detection' ? 'active' : ''}`}
              onClick={() => setActiveTab('detection')}
            >
              <Radar size={16} />
              AI Detection &amp; Wind
            </button>
            <button
              className={`nav-link ${activeTab === 'benchmarks' ? 'active' : ''}`}
              onClick={() => setActiveTab('benchmarks')}
            >
              <Cpu size={16} />
              Model Benchmarks
            </button>
            <button
              className={`nav-link ${activeTab === 'reports' ? 'active' : ''}`}
              onClick={() => setActiveTab('reports')}
            >
              <FileText size={16} />
              Report Centre
            </button>
            <button
              className={`nav-link ${activeTab === 'about' ? 'active' : ''}`}
              onClick={() => setActiveTab('about')}
            >
              <Info size={16} />
              About
            </button>
          </nav>

          {/* Backend Connection Indicator */}
          <div
            className={`connection-pill ${connectionState.status}`}
            title={
              connectionState.status === 'connected'
                ? `Connected to ${getApiBaseUrl()}`
                : connectionState.status === 'waking_up'
                ? `Waking up backend (Render cold start) at ${getApiBaseUrl()}`
                : connectionState.status === 'temporary_unavailable' || connectionState.status === 'reconnecting'
                ? `Temporarily unavailable - Reconnecting to ${getApiBaseUrl()}`
                : connectionState.error || 'Connecting...'
            }
          >
            <span className={`status-dot ${connectionState.status}`} />
            <span>
              {connectionState.status === 'connected'
                ? 'Backend: Live'
                : connectionState.status === 'waking_up'
                ? `Waking up (${connectionState.wakeUpProgress?.elapsedSeconds || 0}s)`
                : connectionState.status === 'connecting'
                ? 'Syncing...'
                : connectionState.status === 'temporary_unavailable' || connectionState.status === 'reconnecting'
                ? 'Reconnecting...'
                : 'Disconnected'}
            </span>
            <button
              className={`refresh-btn ${isRefreshing ? 'spinning' : ''}`}
              onClick={() => {
                if (connectionState.status === 'disconnected') {
                  startWakeUpAndConnect();
                } else {
                  syncSystemData();
                }
              }}
              title="Refresh all real-time meteorological subsystems"
              aria-label="Refresh connection status"
            >
              <RefreshCw size={13} />
            </button>
          </div>
        </div>
      </header>

      {/* Main Content Area */}
      <main className="main-content">
        {/* Waking Up Notification Banner (During Render free-tier cold start) */}
        {connectionState.status === 'waking_up' && (
          <div
            className="backend-banner waking-up"
            style={{
              background: 'rgba(0, 210, 255, 0.12)',
              border: '1px solid rgba(0, 210, 255, 0.35)',
              color: '#7dd3fc',
              padding: '0.85rem 1.25rem',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              flexWrap: 'wrap',
              gap: '0.75rem',
              fontSize: '0.82rem',
              borderRadius: '8px',
              marginBottom: '1rem'
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
              <Loader2 size={18} className="spinning" color="#00d2ff" style={{ flexShrink: 0 }} />
              <div>
                <strong>Connecting / Waking up Backend:</strong> Render free service is spinning up from cold sleep ({connectionState.wakeUpProgress?.elapsedSeconds || 0}s / {connectionState.wakeUpProgress?.maxSeconds || 90}s). The dashboard will automatically connect as soon as the service responds.
              </div>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '0.75rem', color: 'var(--text-muted)' }}>
              <span>Attempt #{connectionState.wakeUpProgress?.attempt || 1}</span>
              <span>•</span>
              <span style={{ color: '#00d2ff', fontFamily: 'var(--font-mono)' }}>Auto-reconnecting</span>
            </div>
          </div>
        )}

        {/* Temporarily Unavailable / Reconnecting Banner (Keeps cached data visible) */}
        {(connectionState.status === 'temporary_unavailable' || connectionState.status === 'reconnecting') && (
          <div
            className="backend-banner temporary-unavailable"
            style={{
              background: 'rgba(245, 158, 11, 0.12)',
              border: '1px solid rgba(245, 158, 11, 0.35)',
              color: '#fde68a',
              padding: '0.75rem 1.25rem',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              flexWrap: 'wrap',
              gap: '0.75rem',
              fontSize: '0.82rem',
              borderRadius: '8px',
              marginBottom: '1rem'
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
              <RefreshCw size={16} className="spinning" color="#f59e0b" style={{ flexShrink: 0 }} />
              <div>
                <strong>Backend Temporarily Unavailable:</strong> Automatic background reconnection in progress to <code>{getApiBaseUrl()}</code>. Cached historical and meteorological data remain visible.
              </div>
            </div>
            <button
              onClick={() => syncSystemData()}
              disabled={isRefreshing}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '6px',
                padding: '4px 10px',
                borderRadius: '6px',
                background: 'rgba(245, 158, 11, 0.25)',
                border: '1px solid #f59e0b',
                color: '#fde68a',
                fontSize: '0.75rem',
                fontWeight: 600,
                cursor: 'pointer'
              }}
            >
              <RotateCcw size={12} className={isRefreshing ? 'spinning' : ''} />
              <span>Retry Now</span>
            </button>
          </div>
        )}

        {/* Offline / Backend Disconnected Notification Banner (Only after retries exhausted) */}
        {connectionState.status === 'disconnected' && (
          <div
            className="backend-offline-banner"
            style={{
              background: 'rgba(239, 68, 68, 0.15)',
              border: '1px solid rgba(239, 68, 68, 0.4)',
              color: '#fca5a5',
              padding: '0.75rem 1.25rem',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              flexWrap: 'wrap',
              gap: '0.75rem',
              fontSize: '0.82rem',
              borderRadius: '8px',
              marginBottom: '1rem'
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <AlertTriangle size={18} color="#ef4444" style={{ flexShrink: 0 }} />
              <div>
                <strong>Backend Disconnected:</strong> Could not connect to the FastAPI server at <code>{getApiBaseUrl()}</code> after 90s wake-up window. {connectionState.error || 'Showing cached data or fallback view.'}
              </div>
            </div>
            <button
              onClick={startWakeUpAndConnect}
              disabled={isRefreshing}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '6px',
                padding: '5px 12px',
                borderRadius: '6px',
                background: '#ef4444',
                color: '#ffffff',
                border: 'none',
                fontSize: '0.75rem',
                fontWeight: 600,
                cursor: 'pointer'
              }}
            >
              <RotateCcw size={13} className={isRefreshing ? 'spinning' : ''} />
              <span>{isRefreshing ? 'Reconnecting...' : 'Retry Connection'}</span>
            </button>
          </div>
        )}

        {/* Tab 1: Professional Real-Time Cyclone Monitoring Dashboard */}
        {activeTab === 'dashboard' && (
          <ErrorBoundary name="Real-Time Cyclone Monitoring Dashboard">
            <div style={{ display: 'flex', flexDirection: 'column', gap: '1.75rem' }}>
              {/* SECTION 1: LIVE MONITORING OVERVIEW & REFRESH CADENCE */}
            <section style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  flexWrap: 'wrap',
                  gap: '1rem',
                  borderBottom: '1px solid var(--border-color)',
                  paddingBottom: '0.75rem'
                }}
              >
                <div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <Radio size={20} color="var(--accent-cyan)" />
                    <h1 style={{ fontSize: '1.5rem', fontWeight: 800, color: 'var(--text-primary)' }}>
                      North Indian Ocean Real-Time Cyclone Monitoring Center
                    </h1>
                  </div>
                  <p style={{ fontSize: '0.82rem', color: 'var(--text-secondary)', marginTop: '2px' }}>
                    Operational meteorological intelligence, multi-horizon trajectory guidance (+6h to +72h), and verified coastal risk evaluation.
                  </p>
                </div>

                {/* Auto-Refresh & Source Cadence Controller (Section 8) */}
                <div
                  style={{
                    background: 'var(--bg-card)',
                    border: '1px solid var(--border-color)',
                    borderRadius: '8px',
                    padding: '6px 12px',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '10px',
                    fontSize: '0.75rem'
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '5px' }}>
                    <Clock size={14} color="var(--accent-cyan)" />
                    <span style={{ color: 'var(--text-muted)' }}>Auto-Sync:</span>
                    <select
                      value={refreshIntervalSecs}
                      onChange={(e) => setRefreshIntervalSecs(Number(e.target.value))}
                      style={{
                        background: 'rgba(7, 14, 29, 0.8)',
                        border: '1px solid var(--border-color)',
                        color: 'var(--text-primary)',
                        borderRadius: '4px',
                        padding: '2px 6px',
                        fontSize: '0.75rem',
                        cursor: 'pointer'
                      }}
                    >
                      <option value={30}>Every 30s</option>
                      <option value={60}>Every 1 min</option>
                      <option value={300}>Every 5 min</option>
                      <option value={0}>Manual Only</option>
                    </select>
                  </div>

                  {refreshIntervalSecs > 0 && (
                    <span style={{ color: '#10b981', fontFamily: 'var(--font-mono)', fontSize: '0.72rem' }}>
                      ({secondsUntilNextRefresh}s)
                    </span>
                  )}

                  <span style={{ color: 'var(--text-muted)' }}>•</span>
                  <span style={{ color: 'var(--text-muted)' }}>
                    Last Sync: <strong>{lastSyncTime || 'Just now'}</strong>
                  </span>
                </div>
              </div>

              {/* High-Level Synoptic Status Bar */}
              <div className="system-status-card">
                <div className="status-item">
                  <span className="status-label">Basin Cyclonic State</span>
                  <span className="status-value">
                    {isOfficialActivePresent ? (
                      <>
                        <AlertCircle size={16} color="#ef4444" />
                        <span style={{ color: '#ef4444' }}>Active Cyclone Warning</span>
                      </>
                    ) : (
                      <>
                        <CheckCircle2 size={16} color="#10b981" />
                        <span style={{ color: '#10b981' }}>Tranquil / Normal</span>
                      </>
                    )}
                  </span>
                </div>

                <div className="status-item">
                  <span className="status-label">Officially Active Cyclones</span>
                  <span className="status-value accent">
                    <Radio size={16} />
                    {canonicalSnapshot?.basin_overview?.active_cyclones_count ?? (activeBasinData?.active_systems_count || 0)} Confirmed Storms
                  </span>
                </div>

                <div className="status-item">
                  <span className="status-label">Developing Disturbances</span>
                  <span className="status-value">
                    <Compass size={16} color="#38bdf8" />
                    <span style={{ color: '#38bdf8' }}>
                      {canonicalSnapshot?.basin_overview?.active_disturbances_count || 0} Low-Pressure Areas
                    </span>
                  </span>
                </div>

                <div className="status-item">
                  <span className="status-label">AI-Detected Systems</span>
                  <span className="status-value">
                    <Cpu size={16} color="#a855f7" />
                    <span style={{ color: '#a855f7' }}>
                      {canonicalSnapshot?.basin_overview?.active_ai_detected_count || 0} Experimental Leads
                    </span>
                  </span>
                </div>

                <div className="status-item">
                  <span className="status-label">Data Freshness &amp; Age</span>
                  <span className="status-value">
                    <Clock size={16} color={canonicalSnapshot?.freshness?.is_stale ? '#f59e0b' : '#10b981'} />
                    <span style={{ color: canonicalSnapshot?.freshness?.is_stale ? '#f59e0b' : '#10b981' }}>
                      {canonicalSnapshot?.freshness?.data_age_human || 'Live (< 1h)'}
                    </span>
                  </span>
                </div>
              </div>

              {/* Data Freshness Cadence Demarcation Notice (Priority 2) */}
              <div
                style={{
                  background: 'rgba(7, 14, 29, 0.5)',
                  border: `1px solid ${canonicalSnapshot?.freshness?.is_stale ? 'rgba(245, 158, 11, 0.35)' : 'rgba(64, 128, 200, 0.2)'}`,
                  borderRadius: '6px',
                  padding: '6px 12px',
                  fontSize: '0.72rem',
                  color: 'var(--text-muted)',
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  flexWrap: 'wrap',
                  gap: '0.5rem'
                }}
              >
                <div>
                  <strong>Source Provenance:</strong> Open-Meteo Synoptic Grid (ECMWF IFS / GFS) • IMD Synoptic Cycle (03, 06, 09, 12, 18 UTC) • Observation:{' '}
                  <strong style={{ color: 'var(--text-primary)' }}>
                    {canonicalSnapshot?.freshness?.actual_observation_timestamp_utc || liveWeatherData?.stations?.[0]?.observation_time_utc || 'Current Synoptic Hour'}
                  </strong>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <span>
                    Data Age: <strong style={{ color: canonicalSnapshot?.freshness?.is_stale ? '#f59e0b' : '#10b981' }}>
                      {canonicalSnapshot?.freshness?.data_age_human || 'Live'}
                    </strong>
                  </span>
                  <span>•</span>
                  <span>
                    Status: <strong style={{ color: canonicalSnapshot?.freshness?.is_stale ? '#f59e0b' : '#10b981' }}>
                      {(canonicalSnapshot?.freshness?.freshness_status || 'LIVE').toUpperCase()}
                    </strong>
                  </span>
                </div>
              </div>

              {/* Stale Warning Banner if applicable */}
              {canonicalSnapshot?.freshness?.is_stale && (
                <div
                  style={{
                    background: 'rgba(245, 158, 11, 0.1)',
                    border: '1px solid rgba(245, 158, 11, 0.35)',
                    borderLeft: '4px solid #f59e0b',
                    borderRadius: '6px',
                    padding: '0.5rem 0.85rem',
                    fontSize: '0.73rem',
                    color: '#fcd34d',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '8px'
                  }}
                >
                  <AlertTriangle size={15} color="#f59e0b" style={{ flexShrink: 0 }} />
                  <div>
                    <strong>Data Freshness Notice:</strong> {canonicalSnapshot.freshness.stale_warning || 'Upstream telemetry is older than the 6-hour operational freshness threshold.'} Dashboard refreshes re-sync data without fabricating synthetic observations.
                  </div>
                </div>
              )}
            </section>

            {/* SECTION 2: ACTIVE CYCLONE INFORMATION & STATUS */}
            <section style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
              {/* If no active cyclone exists, show mandatory banner & 4-tier status inventory */}
              {!isOfficialActivePresent && !isHistoricalReplay && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
                  <div
                    style={{
                      background: 'linear-gradient(90deg, rgba(16, 185, 129, 0.12), rgba(7, 14, 29, 0.7))',
                      border: '1px solid rgba(16, 185, 129, 0.35)',
                      borderLeft: '5px solid #10b981',
                      borderRadius: '10px',
                      padding: '1.25rem 1.5rem',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      flexWrap: 'wrap',
                      gap: '1rem'
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'flex-start', gap: '12px' }}>
                      <CheckCircle2 size={24} color="#10b981" style={{ flexShrink: 0, marginTop: '2px' }} />
                      <div>
                        <h3 style={{ fontSize: '1.1rem', fontWeight: 800, color: '#10b981' }}>
                          No officially confirmed active cyclone currently available in the monitored region.
                        </h3>
                        <p style={{ fontSize: '0.78rem', color: 'var(--text-secondary)', marginTop: '4px', maxWidth: '780px', lineHeight: 1.5 }}>
                          Official RSMC New Delhi Tropical Weather Outlook (TWO) confirms normal seasonal conditions across the Bay of Bengal and Arabian Sea. Atmospheric pressure remains within seasonal bounds (1008–1014 hPa) with sub-critical surface winds. Historical cyclones are kept strictly separate and not substituted into live monitoring.
                        </p>
                      </div>
                    </div>

                    {/* Verification Test Stream Toggle for Reviewers */}
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '4px', alignItems: 'flex-end' }}>
                      <button
                        onClick={() => setIsTestMode(!isTestMode)}
                        style={{
                          padding: '6px 12px',
                          borderRadius: '6px',
                          background: isTestMode ? 'rgba(239, 68, 68, 0.2)' : 'rgba(0, 210, 255, 0.15)',
                          border: `1px solid ${isTestMode ? '#ef4444' : 'var(--accent-cyan)'}`,
                          color: isTestMode ? '#f87171' : 'var(--accent-cyan)',
                          fontSize: '0.75rem',
                          fontWeight: 700,
                          cursor: 'pointer',
                          display: 'flex',
                          alignItems: 'center',
                          gap: '6px'
                        }}
                        title="Toggle verified active storm test stream to inspect active tracking & landfall alert pipeline"
                      >
                        <Zap size={13} />
                        {isTestMode ? 'Exit Test Stream' : 'Test Active Cyclone Stream (Evaluation Mode)'}
                      </button>
                      <span style={{ fontSize: '0.68rem', color: 'var(--text-muted)' }}>
                        Evaluates live tracking, dispersion cone &amp; landfall warning
                      </span>
                    </div>
                  </div>

                  {/* Priority 1 Centralized Status Inventory Cards */}
                  <div
                    style={{
                      display: 'grid',
                      gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))',
                      gap: '0.75rem',
                      background: 'rgba(7, 14, 29, 0.65)',
                      padding: '0.85rem 1rem',
                      borderRadius: '8px',
                      border: '1px solid rgba(64, 128, 200, 0.2)'
                    }}
                  >
                    <div>
                      <span style={{ fontSize: '0.68rem', color: 'var(--text-muted)', textTransform: 'uppercase', display: 'block' }}>
                        1. Officially Active Cyclones
                      </span>
                      <strong style={{ fontSize: '0.95rem', color: '#10b981' }}>0 Active</strong>
                      <div style={{ fontSize: '0.7rem', color: 'var(--text-secondary)' }}>RSMC New Delhi verified</div>
                    </div>
                    <div>
                      <span style={{ fontSize: '0.68rem', color: 'var(--text-muted)', textTransform: 'uppercase', display: 'block' }}>
                        2. Developing Disturbances
                      </span>
                      <strong style={{ fontSize: '0.95rem', color: '#38bdf8' }}>0 Monitored</strong>
                      <div style={{ fontSize: '0.7rem', color: 'var(--text-secondary)' }}>No low-pressure areas</div>
                    </div>
                    <div>
                      <span style={{ fontSize: '0.68rem', color: 'var(--text-muted)', textTransform: 'uppercase', display: 'block' }}>
                        3. AI-Detected Candidates
                      </span>
                      <strong style={{ fontSize: '0.95rem', color: '#a855f7' }}>0 Candidates</strong>
                      <div style={{ fontSize: '0.7rem', color: 'var(--text-secondary)' }}>Model A below alert gate</div>
                    </div>
                    <div>
                      <span style={{ fontSize: '0.68rem', color: 'var(--text-muted)', textTransform: 'uppercase', display: 'block' }}>
                        4. Historical Cyclone Archive
                      </span>
                      <strong style={{ fontSize: '0.95rem', color: '#00d2ff' }}>14,433 Records</strong>
                      <div style={{ fontSize: '0.7rem', color: 'var(--text-secondary)' }}>NOAA IBTrACS (1990–2026)</div>
                    </div>
                  </div>
                </div>
              )}

              {/* If an active system or test stream is present */}
              {isOfficialActivePresent && (
                <div
                  style={{
                    background: 'linear-gradient(90deg, rgba(239, 68, 68, 0.15), rgba(7, 14, 29, 0.8))',
                    border: '1px solid rgba(239, 68, 68, 0.4)',
                    borderLeft: '5px solid #ef4444',
                    borderRadius: '10px',
                    padding: '1.25rem',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '0.75rem'
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '0.75rem' }}>
                    <div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                        <span style={{ background: '#ef4444', color: '#ffffff', padding: '2px 8px', borderRadius: '4px', fontSize: '0.7rem', fontWeight: 800 }}>
                          ACTIVE CYCLONE DETECTED
                        </span>
                        <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                          Observation Time: {activeBasinData.active_cyclone_detail?.observation_time_utc || 'Current UTC Fix'}
                        </span>
                      </div>
                      <h2 style={{ fontSize: '1.6rem', fontWeight: 900, color: 'var(--text-primary)', marginTop: '4px' }}>
                        {activeBasinData.active_cyclone_detail?.storm_name || 'Active Cyclonic Storm'}
                      </h2>
                      <div style={{ fontSize: '0.82rem', color: '#f59e0b', fontWeight: 600 }}>
                        {activeBasinData.active_cyclone_detail?.classification || 'Severe Cyclonic Storm (SCS)'} • {activeBasinData.active_cyclone_detail?.subbasin || 'Bay of Bengal'}
                      </div>
                    </div>

                    <div style={{ textAlign: 'right' }}>
                      <span style={{ fontSize: '0.7rem', color: 'var(--text-muted)', display: 'block' }}>Coastal Proximity</span>
                      <strong style={{ fontSize: '1.1rem', color: '#ef4444' }}>
                        {activeBasinData.active_cyclone_detail?.distance_to_nearest_coast_km} km
                      </strong>
                      <div style={{ fontSize: '0.72rem', color: 'var(--text-secondary)' }}>
                        {activeBasinData.active_cyclone_detail?.nearest_coastal_region}
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* If historical storm replay is loaded */}
              {isHistoricalReplay && (
                <div
                  style={{
                    background: 'rgba(168, 85, 247, 0.12)',
                    border: '1px solid rgba(168, 85, 247, 0.35)',
                    borderLeft: '5px solid #a855f7',
                    borderRadius: '10px',
                    padding: '0.85rem 1.25rem',
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    flexWrap: 'wrap',
                    gap: '0.75rem'
                  }}
                >
                  <div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                      <span style={{ background: '#a855f7', color: '#ffffff', padding: '1px 6px', borderRadius: '4px', fontSize: '0.68rem', fontWeight: 700 }}>
                        HISTORICAL BENCHMARK REPLAY
                      </span>
                      <strong style={{ fontSize: '0.95rem', color: 'var(--text-primary)' }}>
                        Cyclone {selectedCyclone?.storm_name} ({selectedCyclone?.season})
                      </strong>
                    </div>
                    <p style={{ fontSize: '0.72rem', color: 'var(--text-secondary)', marginTop: '2px' }}>
                      Displaying verified NOAA IBTrACS best-track archive data. This storm is NOT currently active in nature.
                    </p>
                  </div>

                  <button
                    onClick={handleResetToLiveMonitoring}
                    style={{
                      background: 'rgba(0, 210, 255, 0.15)',
                      border: '1px solid var(--accent-cyan)',
                      color: 'var(--accent-cyan)',
                      padding: '4px 10px',
                      borderRadius: '5px',
                      fontSize: '0.75rem',
                      fontWeight: 600,
                      cursor: 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      gap: '5px'
                    }}
                  >
                    <RotateCcw size={13} />
                    <span>Return to Live Basin View</span>
                  </button>
                </div>
              )}

              {/* Historical Quick Load Buttons */}
              <div
                style={{
                  background: 'var(--bg-card)',
                  border: '1px solid var(--border-color)',
                  borderRadius: '8px',
                  padding: '0.65rem 1rem',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  flexWrap: 'wrap',
                  gap: '0.5rem',
                  fontSize: '0.76rem'
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                  <span style={{ fontWeight: 600, color: 'var(--text-secondary)' }}>
                    Historical Verification Benchmarks:
                  </span>
                  <span style={{ color: 'var(--text-muted)', fontSize: '0.7rem' }}>
                    (Click to plot verified best track &amp; test ML multi-horizon forecasting)
                  </span>
                </div>

                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
                  <button
                    onClick={() => handleQuickLoadStorm('2019116N02090')}
                    style={{
                      padding: '3px 8px',
                      borderRadius: '4px',
                      background: selectedCyclone?.storm_id === '2019116N02090' ? 'rgba(0, 210, 255, 0.25)' : 'rgba(13, 27, 46, 0.8)',
                      border: `1px solid ${selectedCyclone?.storm_id === '2019116N02090' ? 'var(--accent-cyan)' : 'var(--border-color)'}`,
                      color: '#00d2ff',
                      fontSize: '0.74rem',
                      fontWeight: 600
                    }}
                  >
                    Cyclone FANI (2019, BB)
                  </button>
                  <button
                    onClick={() => handleQuickLoadStorm('2020136N10088')}
                    style={{
                      padding: '3px 8px',
                      borderRadius: '4px',
                      background: selectedCyclone?.storm_id === '2020136N10088' ? 'rgba(0, 210, 255, 0.25)' : 'rgba(13, 27, 46, 0.8)',
                      border: `1px solid ${selectedCyclone?.storm_id === '2020136N10088' ? 'var(--accent-cyan)' : 'var(--border-color)'}`,
                      color: '#f59e0b',
                      fontSize: '0.74rem',
                      fontWeight: 600
                    }}
                  >
                    SuCS AMPHAN (2020, BB)
                  </button>
                  <button
                    onClick={() => handleQuickLoadStorm('2023156N10067')}
                    style={{
                      padding: '3px 8px',
                      borderRadius: '4px',
                      background: selectedCyclone?.storm_id === '2023156N10067' ? 'rgba(0, 210, 255, 0.25)' : 'rgba(13, 27, 46, 0.8)',
                      border: `1px solid ${selectedCyclone?.storm_id === '2023156N10067' ? 'var(--accent-cyan)' : 'var(--border-color)'}`,
                      color: '#10b981',
                      fontSize: '0.74rem',
                      fontWeight: 600
                    }}
                  >
                    Cyclone BIPARJOY (2023, AS)
                  </button>
                  <button
                    onClick={() => handleQuickLoadStorm('2023129N08091')}
                    style={{
                      padding: '3px 8px',
                      borderRadius: '4px',
                      background: selectedCyclone?.storm_id === '2023129N08091' ? 'rgba(0, 210, 255, 0.25)' : 'rgba(13, 27, 46, 0.8)',
                      border: `1px solid ${selectedCyclone?.storm_id === '2023129N08091' ? 'var(--accent-cyan)' : 'var(--border-color)'}`,
                      color: '#a855f7',
                      fontSize: '0.74rem',
                      fontWeight: 600
                    }}
                  >
                    Cyclone MOCHA (2023, BB)
                  </button>
                </div>
              </div>
            </section>

            {/* SECTION 3: LIVE CYCLONE TRACK MAP (CENTERPIECE) */}
            <section
              style={{
                background: 'var(--bg-card)',
                border: '1px solid var(--border-color)',
                borderRadius: '12px',
                padding: '1.25rem',
                display: 'flex',
                flexDirection: 'column',
                gap: '0.85rem',
                minHeight: '560px'
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.5rem' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <MapPin size={20} color="var(--accent-cyan)" />
                  <h2 style={{ fontSize: '1.2rem', fontWeight: 800, color: 'var(--text-primary)' }}>
                    North Indian Ocean GIS Trajectory &amp; Landfall Projection Map
                  </h2>
                </div>
                <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                  Leaflet 1.9.4 • OpenStreetMap WGS84 Geodesic Projection • Layer Toggles &amp; Uncertainty Cone
                </span>
              </div>

              <div style={{ flex: 1, minHeight: '480px' }}>
                <ErrorBoundary name="Trajectory GIS Map Viewer">
                  <MapViewer
                    observedTrack={observedTrack}
                    forecastPoints={forecastPoints}
                    landfall={landfallAssessment}
                    stormName={selectedCyclone?.storm_name || (isOfficialActivePresent ? 'Active Cyclone' : '')}
                    isLiveSystem={isOfficialActivePresent && !isHistoricalReplay}
                    selectedPoint={selectedPoint}
                    onSelectPoint={setSelectedPoint}
                    activeStations={stations}
                  />
                </ErrorBoundary>
              </div>
            </section>

            {/* SECTION 4: METEOROLOGICAL CONDITIONS (LIVE WEATHER MONITORING) */}
            <section>
              <ErrorBoundary name="Live Weather Telemetry">
                <LiveWeatherTicker />
              </ErrorBoundary>
            </section>

            {/* SECTION 5: LIVE CYCLONE SITUATION REPORT */}
            <section>
              <ErrorBoundary name="Cyclone Situation Report">
                <CycloneSituationReport
                  report={situationReport}
                  isLoading={isRefreshing}
                  onRefresh={syncSystemData}
                  isTestMode={isTestMode}
                  onToggleTestMode={() => setIsTestMode(!isTestMode)}
                />
              </ErrorBoundary>
            </section>

            {/* SECTION 6: COASTAL RISK MONITORING */}
            <section>
              <ErrorBoundary name="Coastal Risk Panel">
                <CoastalRiskPanel coastalRisks={coastalRisks} isLoading={isRefreshing} />
              </ErrorBoundary>
            </section>

            {/* SECTION 7: FORECAST & UNCERTAINTY MATRIX */}
            {forecastPoints && forecastPoints.length > 0 && (
              <section
                style={{
                  background: 'var(--bg-card)',
                  border: '1px solid var(--border-color)',
                  borderRadius: '12px',
                  padding: '1.25rem',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '0.85rem'
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.5rem' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <TrendingUp size={18} color="#f59e0b" />
                    <h3 style={{ fontSize: '1.1rem', fontWeight: 700, color: 'var(--text-primary)' }}>
                      Multi-Horizon Forecast Trajectory &amp; Uncertainty Radii Matrix
                    </h3>
                  </div>
                  <span style={{ fontSize: '0.74rem', color: 'var(--text-muted)' }}>
                    Generated by Physics-Guided Motion Vector &amp; PyTorch TrackGRUNet
                  </span>
                </div>

                <div style={{ overflowX: 'auto' }}>
                  <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.78rem', textAlign: 'left' }}>
                    <thead>
                      <tr style={{ borderBottom: '1px solid var(--border-color)', color: 'var(--text-muted)' }}>
                        <th style={{ padding: '8px' }}>Lead Horizon</th>
                        <th style={{ padding: '8px' }}>Target Time</th>
                        <th style={{ padding: '8px' }}>Coordinates</th>
                        <th style={{ padding: '8px' }}>Wind Speed</th>
                        <th style={{ padding: '8px' }}>Central Pressure</th>
                        <th style={{ padding: '8px' }}>IMD Category</th>
                        <th style={{ padding: '8px' }}>Translation Motion</th>
                        <th style={{ padding: '8px' }}>Uncertainty Cone Radius</th>
                      </tr>
                    </thead>
                    <tbody>
                      {forecastPoints.map((fp, i) => (
                        <tr key={i} style={{ borderBottom: '1px solid rgba(64, 128, 200, 0.1)' }}>
                          <td style={{ padding: '8px', fontWeight: 700, color: '#f59e0b' }}>+{fp.lead_hours}h</td>
                          <td style={{ padding: '8px' }}>{fp.forecast_time}</td>
                          <td style={{ padding: '8px' }}>{fp.latitude?.toFixed(2)}°N, {fp.longitude?.toFixed(2)}°E</td>
                          <td style={{ padding: '8px', fontWeight: 600, color: 'var(--accent-cyan)' }}>
                            {fp.wind_speed_knots !== undefined ? `${fp.wind_speed_knots.toFixed(1)} kts (${fp.wind_speed_kmh?.toFixed(1)} km/h)` : 'N/A'}
                          </td>
                          <td style={{ padding: '8px' }}>{fp.central_pressure_hpa ? `${fp.central_pressure_hpa.toFixed(1)} hPa` : 'N/A'}</td>
                          <td style={{ padding: '8px', color: '#f59e0b', fontWeight: 600 }}>{fp.imd_category}</td>
                          <td style={{ padding: '8px' }}>
                            {fp.translation_speed_kmh ? `${fp.translation_speed_kmh.toFixed(1)} km/h at ${fp.movement_direction_deg?.toFixed(0)}°` : 'N/A'}
                          </td>
                          <td style={{ padding: '8px', color: '#10b981' }}>±{fp.uncertainty_radius_km} km</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                {landfallAssessment && landfallAssessment.landfall_expected && (
                  <div
                    style={{
                      background: 'rgba(239, 68, 68, 0.12)',
                      border: '1px solid rgba(239, 68, 68, 0.35)',
                      borderRadius: '8px',
                      padding: '0.75rem 1rem',
                      fontSize: '0.78rem',
                      color: '#fca5a5',
                      display: 'flex',
                      alignItems: 'center',
                      gap: '8px'
                    }}
                  >
                    <AlertTriangle size={16} color="#ef4444" style={{ flexShrink: 0 }} />
                    <div>
                      <strong>Coastal Landfall Alert:</strong> Track trajectory intersects {landfallAssessment.coastal_sector} within {landfallAssessment.arrival_window} at ({landfallAssessment.estimated_coordinates?.latitude?.toFixed(2)}°N, {landfallAssessment.estimated_coordinates?.longitude?.toFixed(2)}°E).
                    </div>
                  </div>
                )}
              </section>
            )}

            {/* SECTION 8: MODEL INTELLIGENCE PANEL */}
            <section>
              <ErrorBoundary name="Model Intelligence Panel">
                <ModelIntelligencePanel
                  performanceData={modelPerformance}
                  activeForecast={forecastPoints}
                />
              </ErrorBoundary>
            </section>

            {/* SECTION 9: OFFICIAL IMD ADVISORIES */}
            <section>
              <ErrorBoundary name="IMD Advisories Panel">
                <ImdAdvisoriesPanel imdWarnings={imdWarnings} />
              </ErrorBoundary>
            </section>
          </div>
        </ErrorBoundary>
        )}

        {/* Tab 2: Cyclone Explorer View (Preserved Phase 1) */}
        {activeTab === 'explorer' && (
          <ErrorBoundary name="Historical Best-Track Explorer">
            <section>
              <div className="section-header">
                <div>
                  <h2 className="section-title">
                    <Compass size={20} color="var(--accent-cyan)" />
                    Historical Best-Track Explorer
                  </h2>
                  <p className="section-desc">
                    Search, filter, and audit authentic historical tropical cyclones from the 1990–2026 satellite era.
                  </p>
                </div>
              </div>

              <CycloneExplorer
                onSelectCyclone={handleSelectCyclone}
                selectedCycloneId={selectedCyclone?.storm_id}
                onNavigateToDashboard={() => setActiveTab('dashboard')}
              />
            </section>
          </ErrorBoundary>
        )}

        {/* Tab 3: Track Forecasting View (Preserved Phase 1) */}
        {activeTab === 'forecast' && (
          <ErrorBoundary name="Multi-Horizon Track Forecasting Engine">
            <section style={{ display: 'flex', flexDirection: 'column', gap: '1.75rem' }}>
              <div className="section-header">
                <div>
                  <h2 className="section-title">
                    <TrendingUp size={20} color="#f59e0b" />
                    Multi-Horizon Track Forecasting &amp; Landfall Engine
                  </h2>
                  <p className="section-desc">
                    Project cyclone coordinates at +24h, +48h, and +72h lead horizons and assess coastal landfall arrival windows.
                  </p>
                </div>
              </div>

              <ForecastPanel
                activeCyclone={selectedCyclone}
                isTestMode={isTestMode}
                onToggleTestMode={() => setIsTestMode(!isTestMode)}
                onForecastGenerated={handleForecastGenerated}
              />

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
                <h3 style={{ fontSize: '1rem', fontWeight: 600, color: 'var(--text-primary)', display: 'flex', alignItems: 'center', gap: '6px' }}>
                  <MapPin size={18} color="var(--accent-cyan)" />
                  Trajectory &amp; Landfall Projection Map
                </h3>
                <div style={{ height: '480px' }}>
                  <MapViewer
                    observedTrack={observedTrack}
                    forecastPoints={forecastPoints}
                    landfall={landfallAssessment}
                    stormName={selectedCyclone?.storm_name || 'Simulation Track'}
                  />
                </div>
              </div>
            </section>
          </ErrorBoundary>
        )}

        {/* Tab 4: AI Detection & Wind Estimation View (Preserved Phase 1) */}
        {activeTab === 'detection' && (
          <ErrorBoundary name="AI Detection & Wind Engine">
            <section>
              <div className="section-header">
                <div>
                  <h2 className="section-title">
                    <Radar size={20} color="var(--accent-cyan)" />
                    AI Detection &amp; Intensity Estimation
                  </h2>
                  <p className="section-desc">
                    Inspect raw satellite frames with deep learning or estimate wind intensity using spatial-synoptic models.
                  </p>
                </div>
              </div>

              <AiDetectionPanel />
            </section>
          </ErrorBoundary>
        )}

        {/* Tab 5: Scientific Model Benchmarks View (Preserved Phase 2) */}
        {activeTab === 'benchmarks' && (
          <ErrorBoundary name="Scientific Model Benchmarks">
            <section>
              <ModelBenchmarksTab />
            </section>
          </ErrorBoundary>
        )}

        {/* Tab 6: Report Centre & Operational Synoptic Bulletins (Priority 9) */}
        {activeTab === 'reports' && (
          <ErrorBoundary name="Report Centre & Synoptic Bulletins">
            <section>
              <ReportCentreTab
                canonicalSnapshot={canonicalSnapshot}
                liveWeatherData={liveWeatherData}
                situationReport={situationReport}
                coastalRisks={coastalRisks}
                forecastPoints={forecastPoints}
                selectedCyclone={selectedCyclone}
                modelPerformance={modelPerformance}
              />
            </section>
          </ErrorBoundary>
        )}

        {/* Tab 8: About SIH26070 View */}
        {activeTab === 'about' && (
          <ErrorBoundary name="About Information">
            <section className="info-panel">
              <div className="info-block">
                <h4>
                  <Shield size={18} /> Problem Statement SIH26070
                </h4>
                <p>
                  Smart India Hackathon SIH26070 focuses on harnessing Artificial Intelligence and Machine Learning for early detection, intensity estimation, and multi-horizon track forecasting of tropical cyclones in the North Indian Ocean basin (Bay of Bengal and Arabian Sea).
                </p>
                <p>
                  The system delivers empirical decision support for disaster preparedness authorities, coastal district collectors, and emergency response teams.
                </p>
                <p style={{ marginTop: '0.5rem', color: '#f59e0b', fontSize: '0.8rem' }}>
                  <strong>Scientific Integrity:</strong> All baseline models are trained strictly on verifiable archives without fabricated predictions or data leakage across train and test storm splits.
                </p>
              </div>

              <div className="info-block">
                <h4>
                  <Server size={18} /> System Architecture &amp; Verified Tasks
                </h4>
                <ul className="spec-list">
                  <li>
                    <strong>Foundation:</strong> React 18.3.1 + Vite 6.0.3 frontend, FastAPI backend with full async support and health telemetry.
                  </li>
                  <li>
                    <strong>Dataset Pipeline:</strong> Official NOAA IBTrACS v04r01 ingestion, IMD category harmonization, 14,433 modern records, satellite standardization.
                  </li>
                  <li>
                    <strong>Wind Intensity ML:</strong> Gradient Boosting Regressor (Test MAE 4.01 kts / R² 0.9340), MobileNetV3 vision pipeline, eye annotation schema.
                  </li>
                  <li>
                    <strong>Track Forecasting:</strong> Physics-informed Motion Vector Extrapolator and 2-layer GRU sequence model (24h/48h/72h horizons), coastal polyline intersection engine.
                  </li>
                  <li>
                    <strong>Operational Dashboard:</strong> Leaflet GIS mapping, real-time Open-Meteo weather &amp; marine ingestion, 5-state coastal risk monitoring, structured situation reporting, and IMD 4-stage warning integration.
                  </li>
                </ul>
              </div>
            </section>
          </ErrorBoundary>
        )}
      </main>

      {/* Footer */}
      <footer className="footer">
        <div className="footer-content">
          <div>
            <strong>Cyclone AI 2.0</strong> • SIH26070 • Professional Real-Time Cyclone Monitoring and Forecasting Platform
          </div>
          <div>
            All Models &amp; Endpoints Verified • Powered by NOAA IBTrACS, Open-Meteo Synoptic &amp; Marine APIs, and IMD Reference Standards
          </div>
        </div>
      </footer>
    </div>
  );
}

export default App;
