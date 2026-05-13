# Contexto para Fase 3 — Interfaz de Usuario (`index.html` + `src/ui.js`)

**Proyecto:** Paillier + ZKP Benchmark — Tesis Doctoral Isaac Lange Aguilar  
**Fecha de generación:** 2026-05-12  
**Estado:** Fase 2 completada ✓

---

## Qué se completó en las fases anteriores

### Fase 1 — `src/crypto-core.js`

Módulo ES2020 sin dependencias externas. Exporta:

| Función | Firma |
|---------|-------|
| `paillierKeyGen` | `async (bits=1024) → { publicKey, privateKey }` |
| `paillierEncrypt` | `async (m: BigInt, publicKey) → BigInt` |
| `paillierDecrypt` | `(c: BigInt, privateKey) → BigInt` |
| `buildValidSet` | `(n, k) → BigInt[]` |
| `zkpGenerate` | `async (vote, validSet, publicKey) → { ciphertext, proof }` |
| `zkpVerify` | `async (ciphertext, proof, validSet, publicKey) → boolean` |

### Fase 2 — `src/benchmark.js`

Módulo ES2020. Exporta:

| Símbolo | Descripción |
|---------|-------------|
| `DEFAULT_CONFIG` | `{ keyBits:1024, iterations:30, timeoutMs:300000, warmupIterations:2 }` |
| `runFullSuite(config, onProgress, onScenarioComplete)` | `Promise<ScenarioResult[]>` — ejecuta 17 escenarios |
| `runScenario(n, k, config, onProgress)` | `Promise<ScenarioResult>` |
| `cancelBenchmark()` | Detiene la suite en curso |
| `detectBrowser()` | `→ { browser: string, engine: string }` |
| `resultsToCSV(results)` | `→ string` con cabecera CSV exacta |
| `suggestFilename()` | `→ string` p.ej. `"resultados_chrome_1024bits_2026-05-12.csv"` |

**Tipo `ScenarioResult`:**
```javascript
{
  n, k, validSetSize,
  t_enc, t_zkp, t_total,         // medianas en ms, 2 decimales
  t_enc_min, t_enc_max,
  t_zkp_min, t_zkp_max,
  iterations, keyBits,
  browser, engine,
  timestamp,                      // ISO 8601
  status                          // "ok" | "timeout" | "error"
}
```

**Callback `onProgress`** recibe en cada iteración:
```javascript
{
  scenario: { n, k },
  scenarioIndex: number,    // 0-based
  totalScenarios: number,
  iteration: number,        // 1-based
  totalIterations: number,
  t_enc_last: number,       // ms
  t_zkp_last: number,       // ms
}
```

**Matriz de 17 escenarios** (definida internamente en `benchmark.js`):
```
k=1: n=2,4,8,16,32,64
k=2: n=4,8,16,32
k=3: n=4,8,16,24
k=4: n=8,12,16
```

---

## Qué debe hacer la Fase 3

Implementar la interfaz de usuario principal del benchmark. Consta de dos archivos:

```
paillier-zkp-benchmark/
├── index.html        ← Página principal (a crear)
└── src/
    └── ui.js         ← Controlador de UI (a crear)
```

La página debe poder abrirse desde un servidor local estático (sin build step). Usa módulos ES nativos con `<script type="module">`. No requiere frameworks — solo HTML + CSS + JS vanilla.

---

## Estructura visual de `index.html`

### Layout general

```
┌─────────────────────────────────────────────────────┐
│  HEADER: título + info del navegador detectado       │
├───────────────────┬─────────────────────────────────┤
│  PANEL CONFIG     │  PANEL PROGRESO                 │
│  · keyBits        │  · Barra global                 │
│  · iterations     │  · Escenario actual             │
│  · warmup         │  · Últimas latencias             │
│  · [▶ Ejecutar]   │                                 │
│  · [■ Cancelar]   │                                 │
├───────────────────┴─────────────────────────────────┤
│  TABLA DE RESULTADOS (scroll)                       │
│  n | k | |V| | t_enc | t_zkp | t_total | estado    │
├─────────────────────────────────────────────────────┤
│  FOOTER: [⬇ Descargar CSV]  nombre_sugerido.csv     │
└─────────────────────────────────────────────────────┘
```

### Sección HEADER

- Título: `"Benchmark Paillier + ZKP"`
- Subtítulo: `"Tesis doctoral — Votación electrónica homomórfica con pruebas de pertenencia"`
- Chip de entorno detectado: `"Chrome · V8 · 2026-05-12"` (usando `detectBrowser()` + `new Date().toISOString().slice(0,10)`)

### Panel de configuración

| Control | Tipo | Valores / Rango | Default |
|---------|------|-----------------|---------|
| Tamaño de clave | `<select>` | `512 bits`, `1024 bits` | `1024` |
| Iteraciones | `<input type="range">` + número visible | 1 – 100 | `30` |
| Warmup | `<input type="range">` + número visible | 0 – 10 | `2` |
| Escenarios | `<select multiple>` o checkboxes | los 17 escenarios | todos |

Botones:
- **Ejecutar** (`id="btnRun"`) — inicia `runFullSuite`
- **Cancelar** (`id="btnCancel"`, deshabilitado mientras no corre) — llama `cancelBenchmark()`

Durante la ejecución: Ejecutar se deshabilita, Cancelar se habilita.

### Panel de progreso

- **Barra global:** `<progress>` o `<div>` con `width %`. Texto: `"Escenario 3 / 17"`.
- **Barra de iteración:** progreso dentro del escenario actual. Texto: `"Iteración 12 / 30"`.
- **Escenario actual:** `n=8, k=2 (|V|=37)`
- **Últimas latencias:** `t_enc: 4.23 ms   t_zkp: 187.44 ms`
- **ETA estimado** (opcional pero valioso): basado en tiempo promedio de las últimas iteraciones × iteraciones restantes.

### Tabla de resultados

Cabecera fija; filas se agregan en tiempo real conforme llega cada `ScenarioResult` via `onScenarioComplete`.

Columnas:
```
n | k | |V| | t_enc (ms) | t_zkp (ms) | t_total (ms) | min enc | max enc | min zkp | max zkp | iters | estado
```

- `estado` se muestra con color: verde para `"ok"`, naranja para `"timeout"`, rojo para `"error"`.
- Valores numéricos con 2 decimales. Celdas vacías si `status !== "ok"`.
- La fila del escenario en curso se resalta con estilo distinto.

### Footer / exportación

- Botón **Descargar CSV** (`id="btnDownload"`, deshabilitado hasta tener resultados).
- Texto junto al botón mostrando el nombre sugerido: `suggestFilename()`.
- Al hacer click: crear un `Blob`, `URL.createObjectURL`, y disparar descarga.

---

## API de `src/ui.js`

`ui.js` es el controlador. `index.html` lo importa como módulo y llama a una sola función:

```javascript
// Punto de entrada. Llamar al final del <script type="module"> en index.html
export function initUI()
```

Internamente `ui.js` exporta (para facilitar testing unitario):

```javascript
// Construye objeto config a partir del estado actual del formulario
export function readConfig()   // → objeto compatible con DEFAULT_CONFIG + campo "scenarios"

// Formatea milisegundos para mostrar en UI
export function fmtMs(ms)      // → string, p.ej. "4.23" o "" si ms no es número finito

// Calcula ETA en segundos
export function calcETA(elapsedMs, completedIters, totalIters)  // → number | null
```

`ui.js` importa de `benchmark.js`:
```javascript
import {
  runFullSuite, cancelBenchmark, detectBrowser,
  resultsToCSV, suggestFilename, DEFAULT_CONFIG
} from './benchmark.js';
```

---

## Notas de implementación

### Estado de la UI

Manejar tres estados mutuamente exclusivos:

| Estado | `btnRun` | `btnCancel` | `btnDownload` |
|--------|----------|-------------|---------------|
| `idle` | habilitado | deshabilitado | deshabilitado (sin datos) / habilitado (con datos previos) |
| `running` | deshabilitado | habilitado | deshabilitado |
| `done` | habilitado | deshabilitado | habilitado |

### `onProgress` → actualización de UI

El callback se llama en cada iteración (hilo principal, después del `await setTimeout(r,0)` de `benchmark.js`). Solo actualizar DOM, sin bloquear:

```javascript
function onProgress(info) {
  globalBar.value    = info.scenarioIndex / info.totalScenarios;
  iterBar.value      = info.iteration / info.totalIterations;
  currentScenarioEl.textContent = `n=${info.scenario.n}, k=${info.scenario.k}`;
  lastEncEl.textContent = fmtMs(info.t_enc_last);
  lastZkpEl.textContent = fmtMs(info.t_zkp_last);
  // ETA …
}
```

### `onScenarioComplete` → agregar fila a tabla

```javascript
function onScenarioComplete(result) {
  const tr = document.createElement('tr');
  tr.className = result.status;   // 'ok' | 'timeout' | 'error'
  // … rellenar celdas …
  tbody.appendChild(tr);
  highlightCurrentRow(null);      // quitar resaltado del escenario anterior
}
```

### ETA

```javascript
export function calcETA(elapsedMs, completedIters, totalIters) {
  if (completedIters === 0) return null;
  const msPerIter = elapsedMs / completedIters;
  return Math.round(msPerIter * (totalIters - completedIters) / 1000); // segundos
}
```

Mostrar como `"~42 s"` o `"~2 min 3 s"`.

### Selección de escenarios

Si se usa `<select multiple>`, pasar `config.scenarios` a `runFullSuite` como subconjunto filtrado de los 17 escenarios. Si el usuario no selecciona ninguno, ejecutar todos.

La propiedad `scenarios` en el config object es el campo extra que `runFullSuite` ya acepta:
```javascript
// En benchmark.js, runFullSuite ya hace:
const scenarios = cfg.scenarios ?? SCENARIOS;
```

### Tema visual

- Fondo oscuro (`#111` o `#0d0d0d`), texto claro.
- Fuente monoespaciada para tablas y latencias; sans-serif para títulos.
- Colores semánticos:
  - ok: `#4f4` (verde)
  - timeout: `#fa4` (naranja)
  - error: `#f44` (rojo)
  - acento: `#7df` (azul claro) para títulos e indicadores activos.
- Compatible con pantallas anchas (1280px+) y medianas (768px). No es necesario soporte móvil.

---

## Estructura de archivos al final de la Fase 3

```
paillier-zkp-benchmark/
├── index.html               ← Fase 3 (a crear)
├── src/
│   ├── crypto-core.js       ← Fase 1 ✓
│   ├── benchmark.js         ← Fase 2 ✓
│   └── ui.js                ← Fase 3 (a crear)
├── results/
│   └── .gitkeep
├── test-fase1.html          ← Test Fase 1 ✓
└── test-fase2.html          ← Test Fase 2 ✓
```

---

## Cómo probar la Fase 3

Servir desde la raíz del proyecto con cualquier servidor estático:
```
npx serve paillier-zkp-benchmark
# o
python -m http.server 8080 --directory paillier-zkp-benchmark
```

Verificaciones mínimas:

1. **Carga:** `index.html` carga sin errores en consola. El chip de navegador muestra el browser correcto.
2. **Configuración:** Cambiar keyBits a 512, bajar iterations a 3. El config leído por `readConfig()` refleja esos valores.
3. **Ejecución:** Click en Ejecutar → filas aparecen en la tabla conforme terminan. Barra de progreso avanza.
4. **Cancelación:** Click en Cancelar a mitad de la suite → la suite se detiene antes de todos los escenarios; los resultados parciales quedan en la tabla.
5. **Descarga:** Click en Descargar CSV → se descarga un archivo con el nombre sugerido y el contenido correcto (cabecera + una fila por resultado).
6. **Segunda ejecución:** Después de una suite completa, la tabla se limpia y la nueva suite empieza desde cero.

---

## Referencia rápida de importaciones

```javascript
// En index.html:
import { initUI } from './src/ui.js';
initUI();

// En ui.js:
import {
  runFullSuite, cancelBenchmark, detectBrowser,
  resultsToCSV, suggestFilename, DEFAULT_CONFIG,
} from './benchmark.js';
```
