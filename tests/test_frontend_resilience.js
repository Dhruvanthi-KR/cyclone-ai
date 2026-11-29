import assert from 'node:assert';
import {
  normalizeBaseUrl,
  buildApiUrl,
  apiFetch,
  verifyBackendReadiness,
  wakeUpBackend
} from '../frontend/src/services/api.js';

async function testUrlNormalization() {
  console.log('[TEST 1] URL Normalization & Construction');

  // Test 1a: Standard default
  assert.strictEqual(normalizeBaseUrl(''), 'http://127.0.0.1:8000');
  assert.strictEqual(normalizeBaseUrl(null), 'http://127.0.0.1:8000');
  assert.strictEqual(normalizeBaseUrl(undefined), 'http://127.0.0.1:8000');

  // Test 1b: Trailing slashes
  assert.strictEqual(normalizeBaseUrl('https://cyclone-ai-backend-7r11.onrender.com/'), 'https://cyclone-ai-backend-7r11.onrender.com');
  assert.strictEqual(normalizeBaseUrl('https://cyclone-ai-backend-7r11.onrender.com///'), 'https://cyclone-ai-backend-7r11.onrender.com');

  // Test 1c: Trailing /api
  assert.strictEqual(normalizeBaseUrl('https://cyclone-ai-backend-7r11.onrender.com/api'), 'https://cyclone-ai-backend-7r11.onrender.com');
  assert.strictEqual(normalizeBaseUrl('https://cyclone-ai-backend-7r11.onrender.com/api/'), 'https://cyclone-ai-backend-7r11.onrender.com');

  // Test 1d: buildApiUrl prevents duplicate /api
  const url1 = buildApiUrl('/api/health');
  assert(!url1.includes('/api/api/'), `URL must not contain duplicate /api: ${url1}`);
  assert(url1.endsWith('/api/health'), `URL must end with /api/health: ${url1}`);

  const url2 = buildApiUrl('api/health');
  assert(!url2.includes('/api/api/'), `URL must not contain duplicate /api: ${url2}`);
  assert(url2.endsWith('/api/health'), `URL must end with /api/health: ${url2}`);

  console.log('  -> All URL normalization & deduplication assertions PASSED');
}

async function testGetRetryLogic() {
  console.log('[TEST 2] Resilient GET Request Retry on 502/503/504 and Network Errors');

  const originalFetch = globalThis.fetch;
  let attempts = 0;

  // Mock fetch: fails twice with 503 Service Unavailable, then succeeds with 200
  globalThis.fetch = async (url, options) => {
    attempts++;
    if (attempts <= 2) {
      return new Response(JSON.stringify({ message: 'Render cold starting / service booting' }), {
        status: 503,
        statusText: 'Service Unavailable',
        headers: { 'Content-Type': 'application/json' }
      });
    }
    return new Response(JSON.stringify({ status: 'healthy', service: 'Cyclone AI' }), {
      status: 200,
      headers: { 'Content-Type': 'application/json' }
    });
  };

  try {
    const res = await apiFetch('/api/health', { method: 'GET' }, { timeoutMs: 3000, maxRetries: 2, retryDelayMs: 50 });
    assert.strictEqual(res.ok, true, 'GET request should succeed after retries');
    assert.strictEqual(res.status, 200);
    assert.strictEqual(attempts, 3, `Expected 3 attempts (1 initial + 2 retries), got ${attempts}`);
    assert.strictEqual(res.data.status, 'healthy');
    console.log('  -> Safe GET successfully retried on 503 and recovered on attempt 3');
  } finally {
    globalThis.fetch = originalFetch;
  }
}

async function testPostNonDuplication() {
  console.log('[TEST 3] Strict POST Non-Duplication Enforcement');

  const originalFetch = globalThis.fetch;
  let postAttempts = 0;

  // Mock fetch: fails with 502 Bad Gateway
  globalThis.fetch = async (url, options) => {
    postAttempts++;
    return new Response(JSON.stringify({ message: 'Gateway error' }), {
      status: 502,
      statusText: 'Bad Gateway',
      headers: { 'Content-Type': 'application/json' }
    });
  };

  try {
    const res = await apiFetch('/api/predict/wind', {
      method: 'POST',
      body: JSON.stringify({ test: 123 })
    }, { timeoutMs: 3000, maxRetries: 3, retryDelayMs: 50 });

    assert.strictEqual(res.ok, false, 'POST should return false on server error');
    assert.strictEqual(res.status, 502);
    // Crucial check: maxRetries for POST must be strictly 0, so postAttempts is strictly 1!
    assert.strictEqual(postAttempts, 1, `POST request was retried ${postAttempts - 1} times! It must NEVER be retried automatically.`);
    console.log('  -> POST request was NEVER repeated (strictly 1 attempt). Rule 4 verified!');
  } finally {
    globalThis.fetch = originalFetch;
  }
}

async function testColdStartWakeUpSimulation() {
  console.log('[TEST 4] Simulated 90s Cold Start Wake-Up & Progressive Reconnection');

  const originalFetch = globalThis.fetch;
  let probeAttempts = 0;
  const progressLogs = [];

  // Mock fetch: fails for the first 3 probes (simulating Render waking up), then succeeds
  globalThis.fetch = async (url, options) => {
    probeAttempts++;
    if (probeAttempts <= 4) { // /api/health and /api/cyclones/summary for 2 verification cycles
      return new Response(JSON.stringify({ error: 'Server initializing' }), {
        status: 503,
        headers: { 'Content-Type': 'application/json' }
      });
    }
    if (url.includes('/api/health')) {
      return new Response(JSON.stringify({ status: 'healthy', service: 'Cyclone AI' }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' }
      });
    }
    return new Response(JSON.stringify({ dataset_name: 'Cyclone AI Best Tracks', total_records: 14433 }), {
      status: 200,
      headers: { 'Content-Type': 'application/json' }
    });
  };

  try {
    const result = await wakeUpBackend({
      maxDurationMs: 15000,
      probeTimeoutMs: 2000,
      onProgress: (prog) => {
        progressLogs.push(prog);
      }
    });

    assert.strictEqual(result.success, true, 'Backend wake-up should succeed once server becomes available');
    assert(progressLogs.length >= 2, 'Progress events should be dispatched to update UI');
    assert.strictEqual(result.healthData.status, 'healthy');
    assert.strictEqual(result.summaryData.dataset_name, 'Cyclone AI Best Tracks');
    console.log(`  -> Automatic wake-up successfully reconnected on attempt ${result.attempt} without user intervention!`);
  } finally {
    globalThis.fetch = originalFetch;
  }
}

async function runAllFrontendResilienceTests() {
  console.log('=== RUNNING FRONTEND CONNECTION RESILIENCE SUITE ===');
  await testUrlNormalization();
  await testGetRetryLogic();
  await testPostNonDuplication();
  await testColdStartWakeUpSimulation();
  console.log('=== ALL FRONTEND RESILIENCE TESTS PASSED ===');
}

runAllFrontendResilienceTests().catch((err) => {
  console.error('Test failed:', err);
  process.exit(1);
});
