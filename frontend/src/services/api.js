/**
 * Cyclone AI - API Service Layer
 * SIH26070: Cyclone AI - Task 5
 * Complete programmatic interface to FastAPI backend services.
 */

const BASE_URL = import.meta.env.VITE_API_BASE_URL || 'http://127.0.0.1:8000';

export function getApiBaseUrl() {
  return BASE_URL;
}

/**
 * Standardized fetch wrapper with timeout and robust error extraction.
 */
async function apiFetch(endpoint, options = {}, timeoutMs = 12000) {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), timeoutMs);

  // If caller provided an external AbortSignal, link it to the controller
  if (options.signal) {
    if (options.signal.aborted) {
      controller.abort();
    } else {
      options.signal.addEventListener('abort', () => controller.abort(), { once: true });
    }
  }

  try {
    const { signal: _callerSignal, ...fetchOptions } = options;
    const response = await fetch(`${BASE_URL}${endpoint}`, {
      ...fetchOptions,
      signal: controller.signal,
    });

    clearTimeout(timeoutId);

    const contentType = response.headers.get('content-type') || '';
    let responseData = null;
    if (contentType.includes('application/json')) {
      responseData = await response.json();
    } else {
      responseData = await response.text();
    }

    if (!response.ok) {
      let errMsg = `Request failed with status ${response.status}`;
      if (responseData && typeof responseData === 'object') {
        errMsg = responseData.message || responseData.detail || errMsg;
      }
      return { ok: false, status: response.status, error: errMsg, data: null };
    }

    return { ok: true, status: response.status, data: responseData, error: null };
  } catch (err) {
    clearTimeout(timeoutId);
    let message = 'Unable to connect to backend server';
    if (err.name === 'AbortError') {
      message = 'Request timed out after 12 seconds';
    } else if (err instanceof TypeError && err.message.includes('fetch')) {
      message = 'Backend offline or unreachable (Verify FastAPI server is running on port 8000)';
    } else if (err.message) {
      message = err.message;
    }
    return { ok: false, status: 0, error: message, data: null };
  }
}

/**
 * 1. Health check
 */
export async function checkBackendHealth() {
  return apiFetch('/api/health', {
    method: 'GET',
    headers: { 'Accept': 'application/json' },
  }, 5000);
}

/**
 * 2. Historical dataset summary & metadata
 */
export async function fetchCycloneSummary() {
  return apiFetch('/api/cyclones/summary', {
    method: 'GET',
    headers: { 'Accept': 'application/json' },
  });
}

/**
 * 3. Search & filter historical cyclones
 */
export async function fetchCycloneList({ q, year, basin, limit = 50, signal } = {}) {
  const params = new URLSearchParams();
  if (q && q.trim()) params.append('q', q.trim());
  if (year) params.append('year', year);
  if (basin) params.append('basin', basin);
  if (limit) params.append('limit', limit);

  const queryStr = params.toString() ? `?${params.toString()}` : '';
  return apiFetch(`/api/cyclones/list${queryStr}`, {
    method: 'GET',
    headers: { 'Accept': 'application/json' },
    signal,
  });
}

/**
 * 4. Get chronological track points for a single cyclone
 */
export async function fetchCycloneTrack(stormId, { signal } = {}) {
  if (!stormId) return { ok: false, error: 'Storm ID is required' };
  return apiFetch(`/api/cyclones/${encodeURIComponent(stormId)}/track`, {
    method: 'GET',
    headers: { 'Accept': 'application/json' },
    signal,
  });
}

/**
 * 5. Estimate wind intensity from spatial & synoptic features
 */
export async function predictWindIntensity(payload) {
  return apiFetch('/api/predict/wind', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Accept': 'application/json',
    },
    body: JSON.stringify(payload),
  });
}

/**
 * 6. Classify satellite image or inspect vision pipeline
 */
export async function predictImageClassification(file) {
  const formData = new FormData();
  formData.append('file', file);

  return apiFetch('/api/predict/image', {
    method: 'POST',
    body: formData,
  }, 20000);
}

/**
 * 7. Forecast 24h, 48h, 72h track and evaluate landfall
 */
export async function predictTrackForecast(payload) {
  return apiFetch('/api/forecast/track', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Accept': 'application/json',
    },
    body: JSON.stringify(payload),
  }, 30000); // 30s timeout to allow ample headroom on slow cold-starts
}

/**
 * 8. Retrieve held-out test evaluation benchmarks
 */
export async function fetchForecastEvaluation() {
  return apiFetch('/api/forecast/evaluation', {
    method: 'GET',
    headers: { 'Accept': 'application/json' },
  }, 15000);
}

/**
 * 9. Live Meteorological Observations across North Indian Ocean Stations (Cyclone AI 2.0)
 */
export async function fetchLiveWeatherData(forceRefresh = false) {
  const url = `/api/cyclones/live-data${forceRefresh ? '?force_refresh=true' : ''}`;
  return apiFetch(url, {
    method: 'GET',
    headers: { 'Accept': 'application/json' },
  }, 10000);
}

/**
 * 10. Active Cyclones and Elevated Disturbance Monitoring
 */
export async function fetchActiveCyclones(testMode = false) {
  const url = `/api/cyclones/active${testMode ? '?test_mode=true' : ''}`;
  return apiFetch(url, {
    method: 'GET',
    headers: { 'Accept': 'application/json' },
  }, 10000);
}

/**
 * 11. Predict Cyclone Genesis / Formation Probability (Model A)
 */
export async function detectCycloneGenesis(payload) {
  return apiFetch('/api/cyclones/detect', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Accept': 'application/json',
    },
    body: JSON.stringify(payload),
  }, 15000);
}

/**
 * 12. Official IMD 4-Stage Warning Protocol and Reference Guidelines
 */
export async function fetchCycloneWarnings() {
  return apiFetch('/api/cyclones/warnings', {
    method: 'GET',
    headers: { 'Accept': 'application/json' },
  }, 8000);
}

/**
 * 13. Scientific Model Performance & Benchmark Comparison Table
 */
export async function fetchModelPerformance() {
  return apiFetch('/api/models/performance', {
    method: 'GET',
    headers: { 'Accept': 'application/json' },
  }, 10000);
}

/**
 * 14. Historical Storm Multi-Horizon Auto-Forecast (+6h, +12h, +24h, +48h, +72h)
 */
export async function fetchHistoricalStormForecast(stormId) {
  if (!stormId) return { ok: false, error: 'Storm ID is required' };
  return apiFetch(`/api/cyclones/forecast/${encodeURIComponent(stormId)}`, {
    method: 'GET',
    headers: { 'Accept': 'application/json' },
  }, 15000);
}

/**
 * 15. Dedicated Cyclone Situation Report (Live or Historical Replay)
 */
export async function fetchCycloneSituationReport({ stormId, testMode = false } = {}) {
  const params = new URLSearchParams();
  if (stormId) params.append('storm_id', stormId);
  if (testMode) params.append('test_mode', 'true');
  const queryStr = params.toString() ? `?${params.toString()}` : '';
  return apiFetch(`/api/cyclones/situation-report${queryStr}`, {
    method: 'GET',
    headers: { 'Accept': 'application/json' },
  }, 12000);
}

/**
 * 16. Multi-Sector Coastal Risk Monitoring (Andhra Pradesh, Odisha, West Bengal, Tamil Nadu, Gujarat)
 */
export async function fetchCoastalRisks({ stormId, testMode = false } = {}) {
  const params = new URLSearchParams();
  if (stormId) params.append('storm_id', stormId);
  if (testMode) params.append('test_mode', 'true');
  const queryStr = params.toString() ? `?${params.toString()}` : '';
  return apiFetch(`/api/cyclones/coastal-risks${queryStr}`, {
    method: 'GET',
    headers: { 'Accept': 'application/json' },
  }, 10000);
}

/**
 * 17. Canonical Centralized Monitoring Snapshot (Priority 1 & 2)
 */
export async function fetchCanonicalSnapshot({ testMode = false, forceRefresh = false } = {}) {
  const params = new URLSearchParams();
  if (testMode) params.append('test_mode', 'true');
  if (forceRefresh) params.append('force_refresh', 'true');
  const queryStr = params.toString() ? `?${params.toString()}` : '';
  return apiFetch(`/api/cyclones/canonical-snapshot${queryStr}`, {
    method: 'GET',
    headers: { 'Accept': 'application/json' },
  }, 12000);
}

