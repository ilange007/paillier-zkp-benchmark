import {
  paillierKeyGen,
  paillierEncrypt,
  buildValidSet,
  zkpGenerate,
} from './crypto-core.js';

export const DEFAULT_CONFIG = {
  keyBits:          1024,
  iterations:       30,
  timeoutMs:        300_000,
  warmupIterations: 2,
};

const SCENARIOS = [
  { n:  2, k: 1 }, { n:  4, k: 1 }, { n:  8, k: 1 },
  { n: 16, k: 1 }, { n: 32, k: 1 }, { n: 64, k: 1 },
  { n:  4, k: 2 }, { n:  8, k: 2 }, { n: 16, k: 2 }, { n: 32, k: 2 },
  { n:  4, k: 3 }, { n:  8, k: 3 }, { n: 16, k: 3 }, { n: 24, k: 3 },
  { n:  8, k: 4 }, { n: 12, k: 4 }, { n: 16, k: 4 },
];

let _cancelled = false;
let _lastKeyBits = 1024;

export function cancelBenchmark() {
  _cancelled = true;
}

function median(arr) {
  const sorted = [...arr].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 0
    ? (sorted[mid - 1] + sorted[mid]) / 2
    : sorted[mid];
}

export function detectBrowser() {
  const ua = navigator.userAgent;
  if (ua.includes('Brave'))   return { browser: 'Brave',   engine: 'V8' };
  if (ua.includes('OPR'))     return { browser: 'Opera',   engine: 'V8' };
  if (ua.includes('Edg'))     return { browser: 'Edge',    engine: 'V8' };
  if (ua.includes('Chrome'))  return { browser: 'Chrome',  engine: 'V8' };
  if (ua.includes('Firefox')) return { browser: 'Firefox', engine: 'SpiderMonkey' };
  if (ua.includes('Safari'))  return { browser: 'Safari',  engine: 'JavaScriptCore' };
  return { browser: 'Unknown', engine: 'Unknown' };
}

export async function runScenario(n, k, config = DEFAULT_CONFIG, onProgress = null) {
  const cfg = { ...DEFAULT_CONFIG, ...config };
  const validSet = buildValidSet(n, k);
  const validSetSize = validSet.length;
  const { publicKey } = await paillierKeyGen(cfg.keyBits);
  const { browser, engine } = detectBrowser();

  const encTimes = [];
  const zkpTimes = [];

  // Warmup
  for (let w = 0; w < cfg.warmupIterations; w++) {
    if (_cancelled) break;
    const vote = validSet[Math.floor(Math.random() * validSetSize)];
    await paillierEncrypt(vote, publicKey);
    await zkpGenerate(vote, validSet, publicKey);
    await new Promise(r => setTimeout(r, 0));
  }

  for (let i = 0; i < cfg.iterations; i++) {
    if (_cancelled) break;

    const vote = validSet[Math.floor(Math.random() * validSetSize)];

    const t0 = performance.now();
    await paillierEncrypt(vote, publicKey);
    const t1 = performance.now();
    await zkpGenerate(vote, validSet, publicKey);
    const t2 = performance.now();

    const t_enc_last = t1 - t0;
    const t_zkp_last = t2 - t1;
    encTimes.push(t_enc_last);
    zkpTimes.push(t_zkp_last);

    if (onProgress) {
      onProgress({
        scenario: { n, k },
        iteration: i + 1,
        totalIterations: cfg.iterations,
        t_enc_last,
        t_zkp_last,
      });
    }

    await new Promise(r => setTimeout(r, 0));
  }

  const effectiveIter = encTimes.length;
  const t_enc = effectiveIter > 0 ? median(encTimes) : 0;
  const t_zkp = effectiveIter > 0 ? median(zkpTimes) : 0;

  return {
    n,
    k,
    validSetSize,
    t_enc:     +t_enc.toFixed(2),
    t_zkp:     +t_zkp.toFixed(2),
    t_total:   +(t_enc + t_zkp).toFixed(2),
    t_enc_min: effectiveIter > 0 ? +Math.min(...encTimes).toFixed(2) : 0,
    t_enc_max: effectiveIter > 0 ? +Math.max(...encTimes).toFixed(2) : 0,
    t_zkp_min: effectiveIter > 0 ? +Math.min(...zkpTimes).toFixed(2) : 0,
    t_zkp_max: effectiveIter > 0 ? +Math.max(...zkpTimes).toFixed(2) : 0,
    iterations: effectiveIter,
    keyBits:   cfg.keyBits,
    browser,
    engine,
    timestamp: new Date().toISOString(),
    status:    _cancelled && effectiveIter < cfg.iterations ? 'error' : 'ok',
  };
}

export async function runFullSuite(config = DEFAULT_CONFIG, onProgress = null, onScenarioComplete = null) {
  _cancelled = false;
  const cfg = { ...DEFAULT_CONFIG, ...config };
  _lastKeyBits = cfg.keyBits;

  const scenarios = cfg.scenarios ?? SCENARIOS;
  const results = [];

  for (let si = 0; si < scenarios.length; si++) {
    if (_cancelled) break;

    const { n, k } = scenarios[si];

    const wrappedProgress = onProgress
      ? (info) => onProgress({ ...info, scenarioIndex: si, totalScenarios: scenarios.length })
      : null;

    const scenarioPromise = runScenario(n, k, cfg, wrappedProgress);
    const timeoutPromise  = new Promise(r => setTimeout(() => r('timeout'), cfg.timeoutMs));
    const outcome = await Promise.race([scenarioPromise, timeoutPromise]);

    let result;
    if (outcome === 'timeout') {
      const { browser, engine } = detectBrowser();
      result = {
        n, k,
        validSetSize: buildValidSet(n, k).length,
        t_enc: '', t_zkp: '', t_total: '',
        t_enc_min: '', t_enc_max: '', t_zkp_min: '', t_zkp_max: '',
        iterations: 0,
        keyBits: cfg.keyBits,
        browser, engine,
        timestamp: new Date().toISOString(),
        status: 'timeout',
      };
    } else {
      result = outcome;
    }

    results.push(result);
    if (onScenarioComplete) onScenarioComplete(result, si, scenarios.length);
  }

  return results;
}

const CSV_HEADER = 'n,k,validSetSize,t_enc,t_zkp,t_total,t_enc_min,t_enc_max,t_zkp_min,t_zkp_max,iterations,keyBits,browser,engine,timestamp,status';

export function resultsToCSV(results) {
  const rows = results.map(r => [
    r.n, r.k, r.validSetSize,
    r.t_enc, r.t_zkp, r.t_total,
    r.t_enc_min, r.t_enc_max, r.t_zkp_min, r.t_zkp_max,
    r.iterations, r.keyBits,
    r.browser, r.engine,
    r.timestamp, r.status,
  ].join(','));
  return [CSV_HEADER, ...rows].join('\n');
}

export function suggestFilename() {
  const { browser } = detectBrowser();
  const date = new Date().toISOString().slice(0, 10);
  return `resultados_${browser.toLowerCase()}_${_lastKeyBits}bits_${date}.csv`;
}
