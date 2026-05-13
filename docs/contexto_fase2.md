# Contexto para Fase 2 — Motor de Benchmark (`src/benchmark.js`)

**Proyecto:** Paillier + ZKP Benchmark — Tesis Doctoral Isaac Lange Aguilar  
**Fecha de generación:** 2026-05-12  
**Estado:** Fase 1 completada ✓

---

## Qué se completó en la Fase 1

Se implementó `paillier-zkp-benchmark/src/crypto-core.js` con las siguientes funciones exportadas:

| Función | Firma | Descripción |
|---------|-------|-------------|
| `paillierKeyGen` | `async (bits=1024) → { publicKey, privateKey }` | Genera par de claves Paillier |
| `paillierEncrypt` | `async (m: BigInt, publicKey) → BigInt` | Cifra un BigInt |
| `paillierDecrypt` | `(c: BigInt, privateKey) → BigInt` | Descifra un ciphertext |
| `buildValidSet` | `(n, k) → BigInt[]` | Conjunto de votos válidos |
| `zkpGenerate` | `async (vote, validSet, publicKey) → { ciphertext, proof }` | Genera prueba ZKP |
| `zkpVerify` | `async (ciphertext, proof, validSet, publicKey) → boolean` | Verifica prueba ZKP |

### Estructuras de datos exactas

```javascript
// publicKey
{ n: BigInt, g: BigInt, n2: BigInt }

// privateKey
{ lambda: BigInt, mu: BigInt, n2: BigInt, n: BigInt }

// Retorno de zkpGenerate
{
  ciphertext: BigInt,
  proof: {
    challenges: BigInt[],   // longitud = validSet.length
    responses:  BigInt[]    // longitud = validSet.length
  }
}
```

### Comportamiento de `buildValidSet`

```javascript
buildValidSet(4, 1) → [0n, 1n, 2n, 3n, 4n]        // 5 elementos
buildValidSet(4, 2) → [0n, 1n, ..., 10n]            // 11 elementos
buildValidSet(n, k) // tamaño = Σ C(n,i) para i=0..k
```

Los votos son enteros consecutivos: `0` = voto nulo, los demás codifican combinaciones de preferencias en orden lexicográfico.

### Cómo importar el módulo

```javascript
import {
  paillierKeyGen, paillierEncrypt, paillierDecrypt,
  buildValidSet, zkpGenerate, zkpVerify
} from './crypto-core.js';
```

---

## Qué debe hacer la Fase 2

Implementar `paillier-zkp-benchmark/src/benchmark.js`. Este módulo:

1. Importa las 6 funciones de `crypto-core.js`
2. Ejecuta suites de benchmarks sistemáticas sobre la matriz de configuraciones `(n, k)`
3. Mide latencias con `performance.now()` y calcula medianas
4. Reporta progreso via callbacks (sin bloquear el hilo principal)
5. Exporta resultados en formato CSV

### Archivo a crear

```
paillier-zkp-benchmark/src/benchmark.js
```

---

## API completa que debe implementar la Fase 2

### Constantes / configuración por defecto

```javascript
export const DEFAULT_CONFIG = {
  keyBits:           1024,
  iterations:        30,
  timeoutMs:         300_000,   // 5 minutos por escenario
  warmupIterations:  2,
};
```

### Funciones a exportar

```javascript
// Ejecuta la suite completa. Retorna Promise<ScenarioResult[]>
export async function runFullSuite(config, onProgress, onScenarioComplete)

// Ejecuta un solo escenario (n, k). Retorna Promise<ScenarioResult>
export async function runScenario(n, k, config, onProgress)

// Cancela el benchmark en curso
export function cancelBenchmark()

// Detecta navegador. Retorna { browser: string, engine: string }
export function detectBrowser()

// Convierte array de ScenarioResult a string CSV completo con cabecera
export function resultsToCSV(results)

// Genera nombre sugerido para el archivo
// Ejemplo: "resultados_chrome_1024bits_2026-05-12.csv"
export function suggestFilename()
```

### Tipo `ScenarioResult`

```javascript
{
  n:           number,   // candidatos
  k:           number,   // preferencias máximas
  validSetSize: number,  // |buildValidSet(n,k)|
  t_enc:       number,   // mediana de tiempos de cifrado (ms)
  t_zkp:       number,   // mediana de tiempos de zkpGenerate (ms)
  t_total:     number,   // mediana de t_enc + t_zkp (ms)
  t_enc_min:   number,
  t_enc_max:   number,
  t_zkp_min:   number,
  t_zkp_max:   number,
  iterations:  number,   // iteraciones efectivamente ejecutadas
  keyBits:     number,   // 512 o 1024
  browser:     string,   // "Chrome", "Firefox", "Edge", "Opera", "Brave", "Unknown"
  engine:      string,   // "V8", "SpiderMonkey", "Unknown"
  timestamp:   string,   // ISO 8601
  status:      string    // "ok" | "timeout" | "error"
}
```

### Tipo del callback `onProgress`

```javascript
// Llamado en cada iteración con:
{
  scenario:      { n, k },
  scenarioIndex: number,   // 0-based
  totalScenarios: number,
  iteration:     number,   // 1-based
  totalIterations: number,
  t_enc_last:    number,   // ms del último cifrado
  t_zkp_last:    number,   // ms del último zkpGenerate
}
```

### Matriz de configuraciones a ejecutar (en `runFullSuite`)

```javascript
const SCENARIOS = [
  // k=1: crecimiento por n
  { n:  2, k: 1 }, { n:  4, k: 1 }, { n:  8, k: 1 },
  { n: 16, k: 1 }, { n: 32, k: 1 }, { n: 64, k: 1 },
  // k=2
  { n:  4, k: 2 }, { n:  8, k: 2 }, { n: 16, k: 2 }, { n: 32, k: 2 },
  // k=3
  { n:  4, k: 3 }, { n:  8, k: 3 }, { n: 16, k: 3 }, { n: 24, k: 3 },
  // k=4
  { n:  8, k: 4 }, { n: 12, k: 4 }, { n: 16, k: 4 },
];
```

---

## Notas de implementación críticas

### Patrón de medición por iteración

```javascript
// Para cada iteración de un escenario:
const vote = validSet[Math.floor(Math.random() * validSet.length)];

const t0 = performance.now();
const cipher = await paillierEncrypt(vote, publicKey);
const t1 = performance.now();
const { ciphertext, proof } = await zkpGenerate(vote, validSet, publicKey);
const t2 = performance.now();

const t_enc = t1 - t0;   // ms
const t_zkp = t2 - t1;   // ms
```

> **Importante:** Medir `paillierEncrypt` por separado de `zkpGenerate`. La función `zkpGenerate` hace su propia cifra internamente (con randomness explícito), así que el `cipher` de `paillierEncrypt` solo se usa para medir el tiempo de cifrado base; no se pasa a `zkpGenerate`.

### No bloquear el hilo principal

```javascript
// Entre iteraciones, ceder control a la UI:
await new Promise(r => setTimeout(r, 0));
```

Hacer esto **al menos una vez por iteración**. Para escenarios con `validSetSize` grande (k≥3), también considerar ceder dentro de `zkpGenerate`, pero como ese código está en `crypto-core.js` ya implementado, el único punto de cesión disponible en `benchmark.js` es entre iteraciones.

### Cálculo de mediana

```javascript
function median(arr) {
  const sorted = [...arr].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 0
    ? (sorted[mid - 1] + sorted[mid]) / 2
    : sorted[mid];
}
```

Las `warmupIterations` se ejecutan antes de empezar a medir y sus tiempos se descartan.

### Timeout por escenario

```javascript
// Implementar con Promise.race:
const scenarioPromise = runScenario(n, k, config, onProgress);
const timeoutPromise  = new Promise(r => setTimeout(() => r('timeout'), config.timeoutMs));
const result = await Promise.race([scenarioPromise, timeoutPromise]);
if (result === 'timeout') { /* marcar status: 'timeout' */ }
```

### Cancelación

```javascript
let _cancelled = false;

export function cancelBenchmark() { _cancelled = true; }

// Dentro de runScenario / runFullSuite, verificar al inicio de cada iteración:
if (_cancelled) { /* lanzar o retornar resultado parcial */ }
```

Resetear `_cancelled = false` al inicio de `runFullSuite`.

### Detección de navegador

```javascript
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
```

> Verificar Brave **primero** (su UA también contiene "Chrome").

### Formato CSV

La cabecera debe ser exactamente:

```
n,k,validSetSize,t_enc,t_zkp,t_total,t_enc_min,t_enc_max,t_zkp_min,t_zkp_max,iterations,keyBits,browser,engine,timestamp,status
```

Valores numéricos redondeados a 2 decimales. Si `status === 'timeout'`, los tiempos que no se midieron van como string vacío o `""`.

### Generación de nombre de archivo

```javascript
export function suggestFilename() {
  const { browser } = detectBrowser();
  const bits = /* último keyBits usado */ 1024;
  const date = new Date().toISOString().slice(0, 10);
  return `resultados_${browser.toLowerCase()}_${bits}bits_${date}.csv`;
}
```

---

## Estructura de archivos al final de la Fase 2

```
paillier-zkp-benchmark/
├── test-fase1.html          ← Test de Fase 1 (ya existe)
├── src/
│   ├── crypto-core.js       ← Fase 1 (completo ✓)
│   └── benchmark.js         ← Fase 2 (a implementar)
└── results/
    └── .gitkeep
```

---

## Cómo probar la Fase 2

Crear `test-fase2.html` que:
1. Importe `benchmark.js`
2. Ejecute `runFullSuite` con configuración reducida: `iterations: 2`, solo escenarios `{n:4,k:1}` y `{n:4,k:2}`
3. Imprima cada `ScenarioResult` en consola/pantalla
4. Descargue el CSV generado con `resultsToCSV`

Verificaciones mínimas:
- `ScenarioResult.validSetSize` coincide con `buildValidSet(n,k).length`
- `t_total ≈ t_enc + t_zkp` (tolerancia: ±1ms)
- El CSV tiene la cabecera correcta y el número correcto de filas
- `cancelBenchmark()` detiene la suite antes de terminar todos los escenarios

---

## Referencia rápida: cómo usar crypto-core desde benchmark.js

```javascript
import {
  paillierKeyGen,
  paillierEncrypt,
  buildValidSet,
  zkpGenerate
} from './crypto-core.js';

// Generar claves (una sola vez por suite, compartir entre escenarios)
const { publicKey } = await paillierKeyGen(config.keyBits);

// Por cada escenario:
const validSet = buildValidSet(n, k);

// Por cada iteración:
const vote = validSet[Math.floor(Math.random() * validSet.length)];
const t0 = performance.now();
await paillierEncrypt(vote, publicKey);        // solo para medir t_enc
const t1 = performance.now();
await zkpGenerate(vote, validSet, publicKey);  // mide t_zkp (incluye su propio cifrado)
const t2 = performance.now();
```
