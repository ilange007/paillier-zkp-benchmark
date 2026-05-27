# Contexto para Fase 4 — Tests de la UI (`test-fase3.html`)

**Proyecto:** Paillier + ZKP Benchmark — Tesis Doctoral Isaac Lange Aguilar  
**Fecha de generación:** 2026-05-12  
**Estado:** Fase 3 completada ✓

---

## Qué se completó en las fases anteriores

### Fase 1 — `src/crypto-core.js`

Módulo ES2020. Exporta:

| Función | Firma |
|---------|-------|
| `paillierKeyGen` | `async (bits=1024) → { publicKey, privateKey }` |
| `paillierEncrypt` | `async (m: BigInt, publicKey) → BigInt` |
| `paillierDecrypt` | `(c: BigInt, privateKey) → BigInt` |
| `buildValidSet` | `(n, k) → BigInt[]` — size = Σ C(n,i) para i=0..k |
| `zkpGenerate` | `async (vote, validSet, publicKey) → { ciphertext, proof }` |
| `zkpVerify` | `async (ciphertext, proof, validSet, publicKey) → boolean` |

### Fase 2 — `src/benchmark.js`

Módulo ES2020. Exporta:

| Símbolo | Descripción |
|---------|-------------|
| `DEFAULT_CONFIG` | `{ keyBits:1024, iterations:30, timeoutMs:300000, warmupIterations:2 }` |
| `runFullSuite(config, onProgress, onScenarioComplete)` | `Promise<ScenarioResult[]>` |
| `runScenario(n, k, config, onProgress)` | `Promise<ScenarioResult>` |
| `cancelBenchmark()` | Detiene la suite en curso |
| `detectBrowser()` | `→ { browser: string, engine: string }` |
| `resultsToCSV(results)` | `→ string` con cabecera CSV exacta |
| `suggestFilename()` | `→ string` |

`onScenarioComplete` se llama como `(result, scenarioIndex, totalScenarios)`.

### Fase 3 — `index.html` + `src/ui.js`

Interfaz de usuario principal. `ui.js` exporta:

| Símbolo | Firma |
|---------|-------|
| `initUI()` | Monta todos los listeners y callbacks; punto de entrada |
| `readConfig()` | `→ { keyBits, iterations, warmupIterations, scenarios }` |
| `fmtMs(ms)` | `→ string` — 2 dec. si número finito, `""` si no |
| `calcETA(elapsedMs, completedIters, totalIters)` | `→ number \| null` — segundos |

IDs del DOM que usa `ui.js`:

```
browserChip, keyBits, iterations, iterationsNum, warmup, warmupNum,
scenarioSelect, btnRun, btnCancel, btnDownload, suggestedFilename,
globalBarFill, globalBarLabel, iterBarFill, iterBarLabel,
currentScenario, lastEnc, lastZkp, eta, resultsTbody
```

---

## Qué debe hacer la Fase 4

Crear el archivo de prueba para la Fase 3, siguiendo el mismo patrón que `test-fase1.html` y `test-fase2.html`: una página HTML autocontenida, servida estáticamente, sin dependencias externas, que valide de forma automatizada las funciones exportadas de `ui.js` y proporcione un smoke test de integración.

```
paillier-zkp-benchmark/
└── test-fase3.html    ← Fase 4 (a crear)
```

---

## Estructura de `test-fase3.html`

### Secciones

```
┌──────────────────────────────────────────────────────┐
│  H1: Test Fase 3 — UI Controller                     │
├──────────────────────────────────────────────────────┤
│  § 1  Tests unitarios — fmtMs                        │
│  § 2  Tests unitarios — calcETA                      │
│  § 3  Tests unitarios — readConfig                   │
│  § 4  Smoke test de integración                      │
├──────────────────────────────────────────────────────┤
│  Resumen: N passed / M total                         │
└──────────────────────────────────────────────────────┘
```

El estilo sigue el de los otros test files: fondo oscuro `#111`, fuente monoespaciada, colores `.ok` `#4f4` / `.error` `#f44`.

### Estructura de la página

```html
<!DOCTYPE html>
<html lang="es">
<head>
  <meta charset="UTF-8" />
  <title>Test Fase 3 — UI Controller</title>
  <style>/* igual que test-fase1/2 */</style>
</head>
<body>
  <h1>Test Fase 3 — UI Controller</h1>
  <p id="summary">Ejecutando…</p>

  <h2>§1 fmtMs</h2>
  <pre id="log-fmtMs"></pre>

  <h2>§2 calcETA</h2>
  <pre id="log-calcEta"></pre>

  <h2>§3 readConfig</h2>
  <pre id="log-readConfig"></pre>
  <!-- DOM oculto que readConfig necesita para operar -->
  <div id="config-fixture" style="display:none">…</div>

  <h2>§4 Smoke test de integración</h2>
  <p>Ejecuta una suite reducida (1 iteración, 2 escenarios) a través de la UI real cargada en un iframe.</p>
  <button id="btnSmoke">▶ Ejecutar smoke test</button>
  <p id="smokeStatus">—</p>
  <pre id="log-smoke"></pre>
  <iframe id="uiFrame" src="index.html" style="width:100%;height:420px;border:1px solid #444;border-radius:4px;"></iframe>

  <script type="module">
    import { fmtMs, calcETA, readConfig } from './src/ui.js';
    // … código de tests …
  </script>
</body>
</html>
```

---

## Harness de aserciones

Implementar un harness mínimo local (sin framework externo):

```javascript
function assert(description, actual, expected) {
  const pass = JSON.stringify(actual) === JSON.stringify(expected);
  log(logEl, pass, description, actual, expected);
  total++;
  if (pass) passed++;
}

function log(el, pass, desc, actual, expected) {
  const line = document.createElement('div');
  line.className = pass ? 'ok' : 'error';
  line.textContent = pass
    ? `✓ ${desc}`
    : `✗ ${desc}  →  got ${JSON.stringify(actual)}, expected ${JSON.stringify(expected)}`;
  el.appendChild(line);
}

let passed = 0, total = 0;
```

Al final de todos los tests, actualizar el resumen:
```javascript
document.getElementById('summary').textContent =
  `${passed} / ${total} tests pasaron`;
document.getElementById('summary').className = passed === total ? 'ok' : 'error';
```

---

## § 1 — Tests unitarios de `fmtMs`

```javascript
const el = document.getElementById('log-fmtMs');

// Números válidos
assert('fmtMs(4.23456)',   fmtMs(4.23456),   '4.23');
assert('fmtMs(0)',         fmtMs(0),          '0.00');
assert('fmtMs(100)',       fmtMs(100),        '100.00');
assert('fmtMs(0.005)',     fmtMs(0.005),      '0.01');  // redondeo
assert('fmtMs(1000.999)', fmtMs(1000.999),   '1001.00');

// Entradas no numéricas / no finitas → ""
assert('fmtMs(NaN)',       fmtMs(NaN),        '');
assert('fmtMs(Infinity)',  fmtMs(Infinity),   '');
assert('fmtMs(-Infinity)', fmtMs(-Infinity),  '');
assert('fmtMs(null)',      fmtMs(null),       '');
assert('fmtMs(undefined)', fmtMs(undefined),  '');
assert('fmtMs("4.5")',     fmtMs('4.5'),      '');
```

---

## § 2 — Tests unitarios de `calcETA`

```javascript
const el = document.getElementById('log-calcEta');

// Sin iteraciones completadas → null
assert('calcETA(0,0,100)',        calcETA(0, 0, 100),       null);
assert('calcETA(5000,0,50)',      calcETA(5000, 0, 50),     null);

// Cálculo básico: msPerIter * remaining / 1000
// 10 000ms / 10 iters = 1000 ms/iter; 90 restantes → 90 s
assert('calcETA(10000,10,100)',   calcETA(10000, 10, 100),  90);

// Completado (0 restantes) → 0
assert('calcETA(5000,5,5)',       calcETA(5000, 5, 5),      0);

// 1 iter hecha de 2 en 1000ms → ETA 1 s
assert('calcETA(1000,1,2)',       calcETA(1000, 1, 2),      1);

// Redondeo: 1500ms / 1 iter * 1 restante = 1.5 → Math.round → 2
assert('calcETA(1500,1,2)',       calcETA(1500, 1, 2),      2);

// Fracción: 3000ms / 4 iters = 750ms/iter; 4 restantes → 3 s
assert('calcETA(3000,4,8)',       calcETA(3000, 4, 8),      3);
```

---

## § 3 — Tests unitarios de `readConfig`

`readConfig()` lee del DOM. El test monta un "fixture" de elementos ocultos con los mismos IDs que usa `index.html`, llama a `readConfig()`, y verifica el objeto retornado.

### Fixture DOM (en `<div id="config-fixture" style="display:none">`)

```html
<select id="keyBits">
  <option value="512">512 bits</option>
  <option value="1024" selected>1024 bits</option>
</select>
<input type="range" id="iterations" min="1" max="100" value="30">
<span id="iterationsNum">30</span>
<input type="range" id="warmup" min="0" max="10" value="2">
<span id="warmupNum">2</span>
<select id="scenarioSelect" multiple>
  <option value='{"n":2,"k":1}'  selected>n=2, k=1</option>
  <option value='{"n":4,"k":1}'  selected>n=4, k=1</option>
  <option value='{"n":8,"k":1}'  selected>n=8, k=1</option>
  <option value='{"n":16,"k":1}' selected>n=16, k=1</option>
  <option value='{"n":32,"k":1}' selected>n=32, k=1</option>
  <option value='{"n":64,"k":1}' selected>n=64, k=1</option>
  <option value='{"n":4,"k":2}'  selected>n=4, k=2</option>
  <option value='{"n":8,"k":2}'  selected>n=8, k=2</option>
  <option value='{"n":16,"k":2}' selected>n=16, k=2</option>
  <option value='{"n":32,"k":2}' selected>n=32, k=2</option>
  <option value='{"n":4,"k":3}'  selected>n=4, k=3</option>
  <option value='{"n":8,"k":3}'  selected>n=8, k=3</option>
  <option value='{"n":16,"k":3}' selected>n=16, k=3</option>
  <option value='{"n":24,"k":3}' selected>n=24, k=3</option>
  <option value='{"n":8,"k":4}'  selected>n=8, k=4</option>
  <option value='{"n":12,"k":4}' selected>n=12, k=4</option>
  <option value='{"n":16,"k":4}' selected>n=16, k=4</option>
</select>
```

### Casos de prueba

**Caso A — valores por defecto (todo seleccionado):**
```javascript
// El fixture tiene keyBits=1024, iterations=30, warmup=2, 17 opciones seleccionadas
const cfgA = readConfig();
assert('readConfig keyBits',          cfgA.keyBits,          1024);
assert('readConfig iterations',       cfgA.iterations,       30);
assert('readConfig warmupIterations', cfgA.warmupIterations, 2);
assert('readConfig scenarios length', cfgA.scenarios.length, 17);
assert('readConfig scenarios[0]',     cfgA.scenarios[0],     { n: 2, k: 1 });
assert('readConfig scenarios[16]',    cfgA.scenarios[16],    { n: 16, k: 4 });
```

**Caso B — sin escenarios seleccionados → null:**
```javascript
// Deseleccionar todos
Array.from(document.getElementById('scenarioSelect').options)
  .forEach(o => o.selected = false);

const cfgB = readConfig();
assert('readConfig scenarios null when none selected', cfgB.scenarios, null);
```

**Caso C — keyBits y valores cambiados:**
```javascript
document.getElementById('keyBits').value      = '512';
document.getElementById('iterations').value   = '5';
document.getElementById('warmup').value        = '0';
// Seleccionar solo 1 escenario
const opts = document.getElementById('scenarioSelect').options;
Array.from(opts).forEach(o => o.selected = false);
opts[0].selected = true;  // n=2, k=1

const cfgC = readConfig();
assert('readConfig keyBits 512',   cfgC.keyBits,          512);
assert('readConfig iterations 5',  cfgC.iterations,       5);
assert('readConfig warmup 0',      cfgC.warmupIterations, 0);
assert('readConfig 1 scenario',    cfgC.scenarios.length, 1);
assert('readConfig single scen',   cfgC.scenarios[0],     { n: 2, k: 1 });
```

> **Nota:** Los tests de `readConfig` modifican el DOM del fixture. Restaurar los valores por defecto antes de cada caso para evitar interferencias. Ejecutar los casos en orden A → B → C (cada uno parte del estado dejado por el anterior).

---

## § 4 — Smoke test de integración

El smoke test verifica que la UI completa (`initUI` + ciclo ejecutar → resultado en tabla) funciona de extremo a extremo. Se implementa mediante un `<iframe>` apuntando a `index.html` ya que inyectar todos los IDs en la página de test generaría conflictos con el fixture del §3.

### Flujo del smoke test

```javascript
document.getElementById('btnSmoke').addEventListener('click', async () => {
  // 1. Esperar a que el iframe cargue (si no lo ha hecho aún)
  // 2. Obtener referencia al document interno del iframe
  // 3. Modificar la configuración: 512 bits, 1 iteración, warmup 0, escenarios = [n=4,k=1]
  // 4. Hacer click en btnRun del iframe
  // 5. Esperar a que aparezca una fila en resultsTbody (polling con timeout)
  // 6. Verificar la fila: n=4, k=2, estado ok
  // 7. Verificar que btnDownload esté habilitado
  // 8. Verificar que btnRun esté habilitado (volvió a idle/done)
  // 9. Reportar pass/fail en #log-smoke
});
```

### Implementación detallada

```javascript
const frame = document.getElementById('uiFrame');
const smokeLog = document.getElementById('log-smoke');
const smokeStatus = document.getElementById('smokeStatus');

function smokeLog(msg, cls = '') {
  const d = document.createElement('div');
  if (cls) d.className = cls;
  d.textContent = msg;
  document.getElementById('log-smoke').appendChild(d);
}

function waitFor(condition, timeoutMs = 60000, intervalMs = 200) {
  return new Promise((resolve, reject) => {
    const start = Date.now();
    const id = setInterval(() => {
      if (condition()) { clearInterval(id); resolve(); }
      else if (Date.now() - start > timeoutMs) {
        clearInterval(id);
        reject(new Error('waitFor timeout'));
      }
    }, intervalMs);
  });
}

document.getElementById('btnSmoke').addEventListener('click', async () => {
  document.getElementById('log-smoke').innerHTML = '';
  document.getElementById('smokeStatus').textContent = 'Iniciando…';

  try {
    // Esperar carga del iframe
    await waitFor(() => {
      try { return !!frame.contentDocument?.getElementById('btnRun'); }
      catch { return false; }
    }, 10000);
    smokeLog('✓ iframe cargado', 'ok');

    const fd = frame.contentDocument;

    // Configurar suite mínima: 512 bits, 1 iteración, warmup 0
    fd.getElementById('keyBits').value    = '512';
    fd.getElementById('iterations').value = '1';
    fd.getElementById('warmup').value     = '0';

    // Seleccionar solo n=4, k=1
    const opts = fd.getElementById('scenarioSelect').options;
    Array.from(opts).forEach(o => o.selected = false);
    // Encontrar la opción n=4,k=1 (value='{"n":4,"k":1}')
    const target = Array.from(opts).find(o => o.value === '{"n":4,"k":1}');
    if (target) target.selected = true;
    smokeLog('✓ configuración reducida aplicada', 'ok');

    // Ejecutar
    fd.getElementById('btnRun').click();
    smokeLog('✓ btnRun clickado', 'ok');

    // Verificar que btnCancel se habilitó (estado running)
    await waitFor(() => !fd.getElementById('btnCancel').disabled, 3000);
    smokeLog('✓ UI entró en estado running', 'ok');

    // Esperar a que aparezca al menos 1 fila de resultado
    await waitFor(() => fd.getElementById('resultsTbody').rows.length >= 1, 60000);
    smokeLog('✓ fila de resultado apareció en la tabla', 'ok');

    // Esperar a que vuelva a idle/done (btnRun habilitado)
    await waitFor(() => !fd.getElementById('btnRun').disabled, 5000);
    smokeLog('✓ UI volvió a estado done', 'ok');

    // Verificar contenido de la fila
    const row = fd.getElementById('resultsTbody').rows[0];
    const n   = row.cells[0].textContent.trim();
    const k   = row.cells[1].textContent.trim();
    const est = row.cells[11].textContent.trim(); // columna estado

    if (n === '4')  smokeLog('✓ fila.n = 4', 'ok');
    else            smokeLog(`✗ fila.n = ${n}, esperado 4`, 'error');

    if (k === '1')  smokeLog('✓ fila.k = 1', 'ok');
    else            smokeLog(`✗ fila.k = ${k}, esperado 1`, 'error');

    if (est === 'ok') smokeLog('✓ estado = ok', 'ok');
    else              smokeLog(`✗ estado = "${est}", esperado "ok"`, 'error');

    // Verificar btnDownload habilitado
    if (!fd.getElementById('btnDownload').disabled)
      smokeLog('✓ btnDownload habilitado tras resultado', 'ok');
    else
      smokeLog('✗ btnDownload sigue deshabilitado', 'error');

    document.getElementById('smokeStatus').textContent = 'Smoke test completado.';
  } catch (err) {
    smokeLog(`✗ Error: ${err.message}`, 'error');
    document.getElementById('smokeStatus').textContent = 'Smoke test falló.';
  }
});
```

> **Nota importante:** El iframe debe estar en el mismo origen que `test-fase3.html` (mismo servidor estático). Sin servidor, `file://` puede bloquear el acceso cross-frame. Servir siempre con `npx serve paillier-zkp-benchmark` o equivalente.

> El smoke test **no** contribuye al contador `passed/total` del harness de aserciones (§1-§3) porque depende de timing y no es determinista en tiempo. Se reporta por separado en `#log-smoke`.

---

## Tabla de casos de prueba completa

| # | Función | Entrada | Esperado |
|---|---------|---------|----------|
| 1 | `fmtMs` | `4.23456` | `"4.23"` |
| 2 | `fmtMs` | `0` | `"0.00"` |
| 3 | `fmtMs` | `100` | `"100.00"` |
| 4 | `fmtMs` | `0.005` | `"0.01"` |
| 5 | `fmtMs` | `1000.999` | `"1001.00"` |
| 6 | `fmtMs` | `NaN` | `""` |
| 7 | `fmtMs` | `Infinity` | `""` |
| 8 | `fmtMs` | `-Infinity` | `""` |
| 9 | `fmtMs` | `null` | `""` |
| 10 | `fmtMs` | `undefined` | `""` |
| 11 | `fmtMs` | `"4.5"` | `""` |
| 12 | `calcETA` | `(0, 0, 100)` | `null` |
| 13 | `calcETA` | `(5000, 0, 50)` | `null` |
| 14 | `calcETA` | `(10000, 10, 100)` | `90` |
| 15 | `calcETA` | `(5000, 5, 5)` | `0` |
| 16 | `calcETA` | `(1000, 1, 2)` | `1` |
| 17 | `calcETA` | `(1500, 1, 2)` | `2` |
| 18 | `calcETA` | `(3000, 4, 8)` | `3` |
| 19 | `readConfig` — A | keyBits | `1024` |
| 20 | `readConfig` — A | iterations | `30` |
| 21 | `readConfig` — A | warmupIterations | `2` |
| 22 | `readConfig` — A | scenarios.length | `17` |
| 23 | `readConfig` — A | scenarios[0] | `{ n:2, k:1 }` |
| 24 | `readConfig` — A | scenarios[16] | `{ n:16, k:4 }` |
| 25 | `readConfig` — B | scenarios (ninguno selec.) | `null` |
| 26 | `readConfig` — C | keyBits | `512` |
| 27 | `readConfig` — C | iterations | `5` |
| 28 | `readConfig` — C | warmupIterations | `0` |
| 29 | `readConfig` — C | scenarios.length | `1` |
| 30 | `readConfig` — C | scenarios[0] | `{ n:2, k:1 }` |

**Total: 30 tests unitarios** + 1 smoke test de integración.

---

## Estructura de archivos al final de la Fase 4

```
paillier-zkp-benchmark/
├── index.html               ← Fase 3 ✓
├── src/
│   ├── crypto-core.js       ← Fase 1 ✓
│   ├── benchmark.js         ← Fase 2 ✓
│   └── ui.js                ← Fase 3 ✓
├── results/
│   └── .gitkeep
├── test-fase1.html          ← Test Fase 1 ✓
├── test-fase2.html          ← Test Fase 2 ✓
└── test-fase3.html          ← Fase 4 (a crear)
```

---

## Cómo probar la Fase 4

```
npx serve paillier-zkp-benchmark
# → abrir http://localhost:3000/test-fase3.html
```

Verificaciones mínimas:

1. **Tests unitarios:** El resumen muestra `30 / 30 tests pasaron` en verde.
2. **Smoke test:** Click en "Ejecutar smoke test" → el iframe carga `index.html`, se ejecuta 1 iteración para `n=4, k=1`, aparece una fila con estado `ok`, y todos los checks del log aparecen en verde.
3. **Sin errores de consola:** No debe haber errores de módulos ni de acceso al DOM en la consola del navegador.

---

## Referencia rápida de importaciones

```javascript
// En test-fase3.html:
import { fmtMs, calcETA, readConfig } from './src/ui.js';
// initUI NO se importa aquí (se prueba vía iframe)
```

> `initUI` no se importa directamente porque necesita todos los IDs de `index.html` en el DOM, y el fixture del §3 solo provee los IDs de `readConfig`. La integración completa se valida a través del iframe del §4.
