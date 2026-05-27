import {
  runFullSuite, cancelBenchmark, detectBrowser,
  resultsToCSV, suggestFilename, DEFAULT_CONFIG,
} from './benchmark.js';

// ── Pure helpers ──────────────────────────────────────────────────────────────

export function fmtMs(ms) {
  if (typeof ms !== 'number' || !isFinite(ms)) return '';
  return ms.toFixed(2);
}

export function calcETA(elapsedMs, completedIters, totalIters) {
  if (completedIters === 0) return null;
  const msPerIter = elapsedMs / completedIters;
  return Math.round(msPerIter * (totalIters - completedIters) / 1000);
}

export function readConfig() {
  const keyBits = parseInt(document.getElementById('keyBits').value, 10);
  const iterations = parseInt(document.getElementById('iterations').value, 10);
  const warmupIterations = parseInt(document.getElementById('warmup').value, 10);
  const scenarioSelect = document.getElementById('scenarioSelect');
  const selected = Array.from(scenarioSelect.selectedOptions).map(o => JSON.parse(o.value));
  return {
    keyBits,
    iterations,
    warmupIterations,
    scenarios: selected.length > 0 ? selected : null,
  };
}

// ── Private helpers ───────────────────────────────────────────────────────────

function binomialCoeff(n, k) {
  if (k > n) return 0;
  if (k === 0 || k === n) return 1;
  let r = 1;
  for (let i = 0; i < k; i++) r = r * (n - i) / (i + 1);
  return Math.round(r);
}

function calcValidSetSize(n, k) {
  let total = 0;
  for (let i = 0; i <= k; i++) total += binomialCoeff(n, i);
  return total;
}

function fmtETA(seconds) {
  if (seconds === null || !isFinite(seconds) || seconds < 0) return '';
  if (seconds < 60) return `~${seconds} s`;
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `~${m} min ${s} s`;
}

function setState(state, hasResults = false) {
  const btnRun = document.getElementById('btnRun');
  const btnCancel = document.getElementById('btnCancel');
  const btnDownload = document.getElementById('btnDownload');
  if (state === 'idle') {
    btnRun.disabled = false;
    btnCancel.disabled = true;
    btnDownload.disabled = !hasResults;
  } else if (state === 'running') {
    btnRun.disabled = true;
    btnCancel.disabled = false;
    btnDownload.disabled = true;
  } else { // done
    btnRun.disabled = false;
    btnCancel.disabled = true;
    btnDownload.disabled = false;
  }
}

// ── Entry point ───────────────────────────────────────────────────────────────

export function initUI() {
  // Browser chip
  const { browser, engine } = detectBrowser();
  const date = new Date().toISOString().slice(0, 10);
  document.getElementById('browserChip').textContent = `${browser} · ${engine} · ${date}`;
  document.getElementById('suggestedFilename').textContent = suggestFilename();

  // Sync range inputs with display spans
  for (const [rangeId, numId] of [['iterations', 'iterationsNum'], ['warmup', 'warmupNum']]) {
    const range = document.getElementById(rangeId);
    const num = document.getElementById(numId);
    num.textContent = range.value;
    range.addEventListener('input', () => { num.textContent = range.value; });
  }

  document.getElementById('btnRun').addEventListener('click', runSuite);
  document.getElementById('btnCancel').addEventListener('click', () => cancelBenchmark());
  document.getElementById('btnDownload').addEventListener('click', downloadCSV);

  setState('idle', false);

  // DOM refs (cached)
  const globalBarFill   = document.getElementById('globalBarFill');
  const globalBarLabel  = document.getElementById('globalBarLabel');
  const iterBarFill     = document.getElementById('iterBarFill');
  const iterBarLabel    = document.getElementById('iterBarLabel');
  const currentScenEl   = document.getElementById('currentScenario');
  const lastEncEl       = document.getElementById('lastEnc');
  const lastZkpEl       = document.getElementById('lastZkp');
  const etaEl           = document.getElementById('eta');
  const tbody           = document.getElementById('resultsTbody');

  let _results      = [];
  let _startTime    = 0;
  let _currentRowEl = null;

  function onProgress(info) {
    const totalIters     = info.totalScenarios * info.totalIterations;
    const completedIters = info.scenarioIndex * info.totalIterations + info.iteration;

    const globalPct = (info.scenarioIndex + info.iteration / info.totalIterations) / info.totalScenarios;
    globalBarFill.style.width   = `${Math.min(globalPct * 100, 100).toFixed(1)}%`;
    globalBarLabel.textContent  = `Escenario ${info.scenarioIndex + 1} / ${info.totalScenarios}`;

    iterBarFill.style.width  = `${(info.iteration / info.totalIterations * 100).toFixed(1)}%`;
    iterBarLabel.textContent = `Iteración ${info.iteration} / ${info.totalIterations}`;

    const vs = calcValidSetSize(info.scenario.n, info.scenario.k);
    currentScenEl.textContent = `n=${info.scenario.n}, k=${info.scenario.k} (|V|=${vs})`;
    lastEncEl.textContent     = fmtMs(info.t_enc_last);
    lastZkpEl.textContent     = fmtMs(info.t_zkp_last);

    const eta = calcETA(performance.now() - _startTime, completedIters, totalIters);
    etaEl.textContent = fmtETA(eta);
  }

  function onScenarioComplete(result) {
    if (_currentRowEl) _currentRowEl.classList.remove('current');

    const ok = result.status === 'ok';
    const cells = [
      result.n, result.k, result.validSetSize,
      ok ? fmtMs(result.t_enc)     : '—',
      ok ? fmtMs(result.t_zkp)     : '—',
      ok ? fmtMs(result.t_total)   : '—',
      ok ? fmtMs(result.t_enc_min) : '—',
      ok ? fmtMs(result.t_enc_max) : '—',
      ok ? fmtMs(result.t_zkp_min) : '—',
      ok ? fmtMs(result.t_zkp_max) : '—',
      ok ? result.iterations       : '—',
      `<span class="status-badge ${result.status}">${result.status}</span>`,
    ];

    const tr = document.createElement('tr');
    tr.className    = result.status;
    tr.dataset.n    = result.n;
    tr.dataset.k    = result.k;
    tr.innerHTML    = cells.map(v => `<td>${v}</td>`).join('');
    tbody.appendChild(tr);
    tr.scrollIntoView({ block: 'nearest' });

    _currentRowEl = tr;
    _currentRowEl.classList.add('current');
    _results.push(result);

    document.getElementById('suggestedFilename').textContent = suggestFilename();
  }

  async function runSuite() {
    tbody.innerHTML = '';
    _results       = [];
    _currentRowEl  = null;
    _startTime     = performance.now();

    globalBarFill.style.width  = '0%';
    globalBarLabel.textContent = 'Iniciando…';
    iterBarFill.style.width    = '0%';
    iterBarLabel.textContent   = '';
    currentScenEl.textContent  = '—';
    lastEncEl.textContent      = '—';
    lastZkpEl.textContent      = '—';
    etaEl.textContent          = '';

    setState('running');

    try {
      await runFullSuite(readConfig(), onProgress, onScenarioComplete);
    } finally {
      if (_currentRowEl) _currentRowEl.classList.remove('current');
      globalBarFill.style.width  = '100%';
      globalBarLabel.textContent = `Completado — ${_results.length} escenario${_results.length !== 1 ? 's' : ''}`;
      setState(_results.length > 0 ? 'done' : 'idle', _results.length > 0);
    }
  }

  function downloadCSV() {
    if (_results.length === 0) return;
    const csv  = resultsToCSV(_results);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url  = URL.createObjectURL(blob);
    const a    = document.createElement('a');
    a.href     = url;
    a.download = suggestFilename();
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  }
}
