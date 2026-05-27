# Contexto para Fase 5 — (extensión futura)

**Proyecto:** Paillier + ZKP Benchmark — Tesis Doctoral Isaac Lange Aguilar  
**Fecha de generación:** 2026-05-12  
**Estado:** Fase 4 completada ✓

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

### Fase 4 — `test-fase3.html`

Página de tests para la Fase 3. HTML autocontenido, sin dependencias externas, servido estáticamente. Valida las exportaciones públicas de `ui.js` con 30 tests unitarios automatizados y 1 smoke test de integración.

---

## Detalle de la Fase 4 — `test-fase3.html`

### Ubicación

```
paillier-zkp-benchmark/test-fase3.html
```

### Importaciones

```javascript
import { fmtMs, calcETA, readConfig } from './src/ui.js';
// initUI no se importa: se prueba vía iframe en el §4
```

### Harness de aserciones

Implementación local sin framework externo. La firma es:

```javascript
function assert(el, description, actual, expected)
```

Compara con `JSON.stringify`. Acumula contadores `passed` y `total`. Al finalizar escribe el resumen en `#summary` con clase `ok` o `error`.

```javascript
function logLine(el, pass, desc, actual, expected)
// Agrega un <div class="ok|error"> al elemento `el` con ✓ o ✗ + detalle
```

### Secciones y casos de prueba

#### §1 — `fmtMs` (11 tests, `#log-fmtMs`)

| # | Entrada | Esperado | Razón |
|---|---------|----------|-------|
| 1 | `4.23456` | `"4.23"` | redondeo a 2 dec. |
| 2 | `0` | `"0.00"` | cero |
| 3 | `100` | `"100.00"` | entero |
| 4 | `0.005` | `"0.01"` | redondeo bancario |
| 5 | `1000.999` | `"1001.00"` | cruce de unidad |
| 6 | `NaN` | `""` | no finito |
| 7 | `Infinity` | `""` | no finito |
| 8 | `-Infinity` | `""` | no finito |
| 9 | `null` | `""` | `typeof null !== 'number'` |
| 10 | `undefined` | `""` | `typeof undefined !== 'number'` |
| 11 | `"4.5"` | `""` | string, no número |

#### §2 — `calcETA` (7 tests, `#log-calcEta`)

| # | `(elapsedMs, completedIters, totalIters)` | Esperado | Razón |
|---|------------------------------------------|----------|-------|
| 12 | `(0, 0, 100)` | `null` | sin iters completadas |
| 13 | `(5000, 0, 50)` | `null` | sin iters completadas |
| 14 | `(10000, 10, 100)` | `90` | 1000 ms/iter × 90 restantes / 1000 |
| 15 | `(5000, 5, 5)` | `0` | 0 restantes → 0 s |
| 16 | `(1000, 1, 2)` | `1` | 1000 ms/iter × 1 / 1000 |
| 17 | `(1500, 1, 2)` | `2` | 1500 ms × 1 / 1000 → Math.round → 2 |
| 18 | `(3000, 4, 8)` | `3` | 750 ms/iter × 4 / 1000 |

#### §3 — `readConfig` (12 tests, `#log-readConfig`)

Opera sobre un fixture DOM oculto (`#config-fixture`) con los mismos IDs que usa `index.html`. Los tres casos se ejecutan en secuencia; cada uno parte del estado dejado por el anterior.

**Fixture DOM** (en `<div id="config-fixture" style="display:none">`):

- `<select id="keyBits">` — opción `1024` seleccionada por defecto
- `<input type="range" id="iterations" value="30">`
- `<input type="range" id="warmup" value="2">`
- `<select id="scenarioSelect" multiple>` — 17 opciones, todas seleccionadas

**Caso A — valores por defecto (6 asserts):**

```javascript
assert(el, 'readConfig keyBits',          cfgA.keyBits,          1024);
assert(el, 'readConfig iterations',       cfgA.iterations,       30);
assert(el, 'readConfig warmupIterations', cfgA.warmupIterations, 2);
assert(el, 'readConfig scenarios length', cfgA.scenarios.length, 17);
assert(el, 'readConfig scenarios[0]',     cfgA.scenarios[0],     { n: 2, k: 1 });
assert(el, 'readConfig scenarios[16]',    cfgA.scenarios[16],    { n: 16, k: 4 });
```

**Caso B — ningún escenario seleccionado (1 assert):**

Deselecciona todos los `<option>`. Verifica `scenarios === null`.

**Caso C — valores alterados (5 asserts):**

Fija `keyBits=512`, `iterations=5`, `warmup=0`, selecciona solo `opts[0]` (`n=2, k=1`). Verifica cada campo del objeto resultante.

#### §4 — Smoke test de integración (`#log-smoke`, `#uiFrame`)

No contribuye a los contadores `passed/total` (depende de timing). Se lanza con `<button id="btnSmoke">`.

**Mecanismo:** un `<iframe id="uiFrame" src="index.html">` carga la UI real. El test accede a `frame.contentDocument` para manipular el DOM interno y observar el resultado.

**Función auxiliar:**

```javascript
function waitFor(condition, timeoutMs = 60000, intervalMs = 200) → Promise<void>
// Polling cada 200 ms hasta que condition() sea truthy o expire el timeout
```

**Flujo del smoke test:**

1. Esperar a que `frame.contentDocument.getElementById('btnRun')` exista (timeout 10 s)
2. Fijar configuración mínima: `keyBits=512`, `iterations=1`, `warmup=0`
3. Seleccionar solo el escenario `{"n":4,"k":1}`
4. Hacer `.click()` en `btnRun`
5. Verificar que `btnCancel` se habilita → estado `running` (timeout 3 s)
6. Esperar ≥ 1 fila en `resultsTbody` (timeout 60 s)
7. Esperar que `btnRun` vuelva a habilitarse → estado `done` (timeout 5 s)
8. Verificar `row.cells[0] = "4"`, `row.cells[1] = "1"`, `row.cells[11] = "ok"`
9. Verificar `btnDownload` habilitado

**IDs del DOM de `test-fase3.html`:**

```
summary, log-fmtMs, log-calcEta, log-readConfig,
config-fixture, keyBits, iterations, iterationsNum,
warmup, warmupNum, scenarioSelect,
btnSmoke, smokeStatus, log-smoke, uiFrame
```

### Decisión de implementación relevante

El documento de contexto original nombraba `smokeLog` tanto como variable DOM como función, creando un conflicto de identificadores. Se resolvió eliminando la variable DOM y nombrando la función `addSmokeLog`, accediendo al elemento directamente con `document.getElementById('log-smoke')` dentro del cuerpo de la función.

### Cómo ejecutar

```bash
npx serve paillier-zkp-benchmark
# → abrir http://localhost:3000/test-fase3.html
```

Criterios de éxito:
1. `#summary` muestra **30 / 30 tests pasaron** en verde (`#4f4`)
2. Click en "▶ Ejecutar smoke test" → todos los checks del `#log-smoke` en verde
3. Consola del navegador sin errores de módulo ni de DOM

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
└── test-fase3.html          ← Fase 4 ✓
```

---

## Tabla de tests completa — Fase 4

| # | Sección | Función | Entrada | Esperado |
|---|---------|---------|---------|----------|
| 1 | §1 | `fmtMs` | `4.23456` | `"4.23"` |
| 2 | §1 | `fmtMs` | `0` | `"0.00"` |
| 3 | §1 | `fmtMs` | `100` | `"100.00"` |
| 4 | §1 | `fmtMs` | `0.005` | `"0.01"` |
| 5 | §1 | `fmtMs` | `1000.999` | `"1001.00"` |
| 6 | §1 | `fmtMs` | `NaN` | `""` |
| 7 | §1 | `fmtMs` | `Infinity` | `""` |
| 8 | §1 | `fmtMs` | `-Infinity` | `""` |
| 9 | §1 | `fmtMs` | `null` | `""` |
| 10 | §1 | `fmtMs` | `undefined` | `""` |
| 11 | §1 | `fmtMs` | `"4.5"` | `""` |
| 12 | §2 | `calcETA` | `(0, 0, 100)` | `null` |
| 13 | §2 | `calcETA` | `(5000, 0, 50)` | `null` |
| 14 | §2 | `calcETA` | `(10000, 10, 100)` | `90` |
| 15 | §2 | `calcETA` | `(5000, 5, 5)` | `0` |
| 16 | §2 | `calcETA` | `(1000, 1, 2)` | `1` |
| 17 | §2 | `calcETA` | `(1500, 1, 2)` | `2` |
| 18 | §2 | `calcETA` | `(3000, 4, 8)` | `3` |
| 19 | §3-A | `readConfig` | keyBits | `1024` |
| 20 | §3-A | `readConfig` | iterations | `30` |
| 21 | §3-A | `readConfig` | warmupIterations | `2` |
| 22 | §3-A | `readConfig` | scenarios.length | `17` |
| 23 | §3-A | `readConfig` | scenarios[0] | `{ n:2, k:1 }` |
| 24 | §3-A | `readConfig` | scenarios[16] | `{ n:16, k:4 }` |
| 25 | §3-B | `readConfig` | scenarios (ninguno) | `null` |
| 26 | §3-C | `readConfig` | keyBits | `512` |
| 27 | §3-C | `readConfig` | iterations | `5` |
| 28 | §3-C | `readConfig` | warmupIterations | `0` |
| 29 | §3-C | `readConfig` | scenarios.length | `1` |
| 30 | §3-C | `readConfig` | scenarios[0] | `{ n:2, k:1 }` |
| — | §4 | smoke test | suite n=4,k=1 × 1 iter | fila ok + btnDownload habilitado |

**Total: 30 tests unitarios** + 1 smoke test de integración.
