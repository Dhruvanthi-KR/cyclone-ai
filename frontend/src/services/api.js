/**
 * Cyclone AI - API Service Layer
 * SIH26070: Cyclone AI - Task 5
 * Complete programmatic interface to FastAPI backend services.
 */

const RAW_BASE_URL =
  (typeof import.meta !== 'undefined' && import.meta.env && import.meta.env.VITE_API_BASE_URL) ||
  (typeof process !== 'undefined' && process.env && process.env.VITE_API_BASE_URL) ||
  'http://127.0.0.1:8000';

/**
 * Normalizes a base URL by trimming whitespace, trailing slashes,
 * and any trailing '/api' suffix so that endpoints can safely append '/api/...'.
 */
export function normalizeBaseUrl(rawUrl) {
  let url = (rawUrl || '').trim();
  if (!url) {
    return 'http://127.0.0.1:8000';
  }
  // Remove any trailing slashes
  url = url.replace(/\/+$/, '');
  // If the base URL ends with /api (e.g. https://.../api), strip it
  // because endpoints consistently begin with /api
  url = url.replace(/\/api$/, '');
  return url;
}

const BASE_URL = normalizeBaseUrl(RAW_BASE_URL);

export function getApiBaseUrl() {
  return BASE_URL;
}

/**
 * Builds a valid absolute URL for an endpoint, guaranteeing no duplicate '/api' or double slashes.
 */
export function buildApiUrl(endpoint) {
  const base = getApiBaseUrl();
  let cleanEndpoint = (endpoint || '').trim();
  if (!cleanEndpoint.startsWith('/')) {
    cleanEndpoint = `/${cleanEndpoint}`;
  }
  // Ensure we don't end up with /api/api/...
  cleanEndpoint = cleanEndpoint.replace(/^\/api\/api\//, '/api/');
  return `${base}${cleanEndpoint}`;
}

/**
 * Standardized fetch wrapper with sensible timeouts, automatic retry for safe GET requests,
 * strict preservation of POST non-duplication, and leak-free AbortController cleanup.
 *
 * @param {string} endpoint - API path (e.g. '/api/health')
 * @param {RequestInit & { signal?: AbortSignal }} options - Standard fetch options
 * @param {number | { timeoutMs?: number, maxRetries?: number, retryDelayMs?: number }} config - Config or timeout in ms
 */
export async function apiFetch(endpoint, options = {}, config = {}) {
  const isConfigNumber = typeof config === 'number';
  const timeoutMs = isConfigNumber ? config : (config.timeoutMs ?? 15000);

  const method = (options.method || 'GET').toUpperCase();
  const isSafeMethod = method === 'GET' || method === 'HEAD';

  // Strictly enforce Rule 4: Never automatically repeat POST (or mutating) requests.
  // Retry safe GET requests only.
  const maxRetries = isSafeMethod
    ? (isConfigNumber ? 2 : (config.maxRetries ?? 2))
    : 0;
  const initialRetryDelay = isConfigNumber ? 1000 : (config.retryDelayMs ?? 1000);

  const fullUrl = buildApiUrl(endpoint);
  let attempt = 0;

  while (attempt <= maxRetries) {
    const controller = new AbortController();
    let timeoutId = null;
    let externalAbortHandler = null;

    // Link caller's external AbortSignal if provided
    if (options.signal) {
      if (options.signal.aborted) {
        controller.abort();
      } else {
        externalAbortHandler = () => controller.abort();
        options.signal.addEventListener('abort', externalAbortHandler, { once: true });
      }
    }

    try {
      timeoutId = setTimeout(() => controller.abort(), timeoutMs);

      const { signal: _callerSignal, ...fetchOptions } = options;
      const response = await fetch(fullUrl, {
        ...fetchOptions,
        signal: controller.signal,
      });

      clearTimeout(timeoutId);
      timeoutId = null;

      const contentType = response.headers.get('content-type') || '';
      let responseData = null;
      if (contentType.includes('application/json')) {
        responseData = await response.json();
      } else {
        responseData = await response.text();
      }

      // Check for transient server errors (502, 503, 504) that can be safely retried on GET
      if (!response.ok) {
        const isTransientStatus = [502, 503, 504].includes(response.status);
        if (isSafeMethod && isTransientStatus && attempt < maxRetries && !options.signal?.aborted) {
          attempt++;
          const delay = initialRetryDelay * Math.pow(1.5, attempt - 1);
          await new Promise((res) => setTimeout(res, delay));
          continue;
        }

        let errMsg = `Request failed with status ${response.status}`;
        if (responseData && typeof responseData === 'object') {
          errMsg = responseData.message || responseData.detail || errMsg;
        }
        return { ok: false, status: response.status, error: errMsg, data: null };
      }

      return { ok: true, status: response.status, data: responseData, error: null };
    } catch (err) {
      if (timeoutId) {
        clearTimeout(timeoutId);
        timeoutId = null;
      }

      // If user aborted deliberately via external signal, do not retry
      if (options.signal?.aborted) {
        return { ok: false, status: 0, error: 'Request aborted by user', data: null };
      }

      // Transient network errors or timeouts on safe GET requests can be retried
      const isAbortDueToTimeout = err.name === 'AbortError';
      const isNetworkError = err instanceof TypeError;

      if (isSafeMethod && (isAbortDueToTimeout || isNetworkError) && attempt < maxRetries) {
        attempt++;
        const delay = initialRetryDelay * Math.pow(1.5, attempt - 1);
        await new Promise((res) => setTimeout(res, delay));
        continue;
      }

      let message = 'Unable to connect to backend server';
      if (err.name === 'AbortError') {
        message = `Request timed out after ${Math.round(timeoutMs / 1000)} seconds`;
      } else if (err instanceof TypeError && err.message.includes('fetch')) {
        message = `Backend offline or unreachable (Failed to connect to ${getApiBaseUrl()})`;
      } else if (err.message) {
        message = err.message;
      }
      return { ok: false, status: 0, error: message, data: null };
    } finally {
      if (timeoutId) {
        clearTimeout(timeoutId);
      }
      if (options.signal && externalAbortHandler) {
        options.signal.removeEventListener('abort', externalAbortHandler);
      }
    }
  }

  return { ok: false, status: 0, error: 'Max retries exhausted without response', data: null };
}

/**
 * 1. Health check (direct probe to /api/health)
 */
export async function checkBackendHealth(timeoutMs = 8000) {
  return apiFetch('/api/health', {
    method: 'GET',
    headers: { 'Accept': 'application/json' },
  }, { timeoutMs, maxRetries: 1 });
}

/**
 * Validates consistency between health endpoint and actual application endpoints.
 * Requirement 7: Verifies both /api/health and /api/cyclones/summary.
 * Backend is considered connected only if both return consistent, valid results.
 */
export async function verifyBackendReadiness(timeoutMs = 10000) {
  try {
    const [healthRes, summaryRes] = await Promise.all([
      apiFetch('/api/health', {
        method: 'GET',
        headers: { 'Accept': 'application/json' },
      }, { timeoutMs, maxRetries: 0 }),
      apiFetch('/api/cyclones/summary', {
        method: 'GET',
        headers: { 'Accept': 'application/json' },
      }, { timeoutMs, maxRetries: 0 })
    ]);

    const isHealthOk = healthRes.ok && healthRes.data?.status === 'healthy';
    const isSummaryOk = summaryRes.ok && summaryRes.data && !summaryRes.data.error;

    if (isHealthOk && isSummaryOk) {
      return {
        ok: true,
        status: 'connected',
        healthData: healthRes.data,
        summaryData: summaryRes.data,
        error: null
      };
    }

    if (isHealthOk && !isSummaryOk) {
      return {
        ok: false,
        status: 'temporary_unavailable',
        healthData: healthRes.data,
        summaryData: null,
        error: `Health OK but application endpoint error: ${summaryRes.error || 'Dataset summary unavailable'}`
      };
    }

    return {
      ok: false,
      status: 'disconnected',
      healthData: null,
      summaryData: null,
      error: healthRes.error || 'Health check failed'
    };
  } catch (err) {
    return {
      ok: false,
      status: 'disconnected',
      healthData: null,
      summaryData: null,
      error: err.message || 'Verification probe failed'
    };
  }
}

/**
 * Automatic backend wake-up manager.
 * Requirement 3:
 * - Check backend health when application starts.
 * - Allow up to 90 seconds for initial cold start.
 * - Retry health checks using progressive delays.
 * - Automatically reconnect when backend becomes available.
 * - Do not require user to press Retry.
 */
export async function wakeUpBackend({
  maxDurationMs = 90000,
  probeTimeoutMs = 8000,
  onProgress = null,
  signal = null
} = {}) {
  const startTime = Date.now();
  let attempt = 0;
  // Progressive backoff schedule: 2s, 3s, 5s, 8s, 10s, 12s, 15s...
  const backoffSchedule = [2000, 3000, 5000, 8000, 10000, 12000, 15000];

  while (Date.now() - startTime < maxDurationMs) {
    if (signal?.aborted) {
      return { success: false, error: 'Wake-up cancelled' };
    }

    attempt++;
    const elapsedSeconds = Math.round((Date.now() - startTime) / 1000);

    if (onProgress) {
      onProgress({
        attempt,
        elapsedSeconds,
        maxSeconds: Math.round(maxDurationMs / 1000),
        phase: attempt === 1 ? 'initial_probe' : 'waking_up',
        message: attempt === 1
          ? 'Probing backend status...'
          : `Waking up backend (${elapsedSeconds}s / ${Math.round(maxDurationMs / 1000)}s - Render cold start)...`
      });
    }

    const check = await verifyBackendReadiness(probeTimeoutMs);
    if (check.ok) {
      return {
        success: true,
        healthData: check.healthData,
        summaryData: check.summaryData,
        elapsedSeconds: Math.round((Date.now() - startTime) / 1000),
        attempt
      };
    }

    // Check if remaining time allows another retry
    const delay = backoffSchedule[Math.min(attempt - 1, backoffSchedule.length - 1)];
    const timeRemaining = maxDurationMs - (Date.now() - startTime);
    if (timeRemaining <= 1000) break;

    const waitTime = Math.min(delay, timeRemaining);
    await new Promise((resolve) => setTimeout(resolve, waitTime));
  }

  return {
    success: false,
    error: `Backend did not respond within ${Math.round(maxDurationMs / 1000)}s. Render cold start may have timed out or service is down.`,
    attempt
  };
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
  }, 12000);
}

/**
 * 10. Active Cyclones and Elevated Disturbance Monitoring
 */
export async function fetchActiveCyclones(testMode = false) {
  const url = `/api/cyclones/active${testMode ? '?test_mode=true' : ''}`;
  return apiFetch(url, {
    method: 'GET',
    headers: { 'Accept': 'application/json' },
  }, 12000);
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
  }, 10000);
}

/**
 * 13. Scientific Model Performance & Benchmark Comparison Table
 */
export async function fetchModelPerformance() {
  return apiFetch('/api/models/performance', {
    method: 'GET',
    headers: { 'Accept': 'application/json' },
  }, 12000);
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
  }, 15000);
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
  }, 12000);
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
  }, 15000);
}
