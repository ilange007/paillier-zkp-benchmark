# Plan de Desarrollo de Software — Paillier+ZKP Benchmark
**Proyecto de Tesis Doctoral — Isaac Lange Aguilar**

---

## Contexto General (leer antes de cada sesión)

Este proyecto implementa un **benchmark de navegador** que mide el rendimiento del esquema criptográfico **Paillier + ZKP (Zero-Knowledge Proof)** en JavaScript puro. El objetivo es medir cómo escalan los tiempos de operación criptográfica cuando varían los parámetros de una votación electrónica (número de candidatos `n` y número de preferencias por voto `k`).

**Hipótesis que se comprueba con el software:** El crecimiento de la latencia es no-lineal respecto a `n` y exponencial respecto a `k`.

**Stack técnico:**
- JavaScript puro (ES2020+), `BigInt` nativo para aritmética de precisión arbitraria
- API `SubtleCrypto` del navegador para SHA-256
- `Chart.js` (CDN) para gráficas — sin frameworks, sin build tools
- Archivos estáticos que se abren directamente con `file://` en el navegador

**Estructura de archivos del proyecto:**

```
paillier-zkp-benchmark/
├── index.html          ← Punto de entrada (dashboard completo)
├── src/
│   ├── crypto-core.js  ← Módulo 1: Paillier + ZKP (Fase 1)
│   ├── benchmark.js    ← Módulo 2: Motor de pruebas (Fase 2)
│   └── charts.js       ← Módulo 3: Gráficas (Fase 3)
└── results/
    └── .gitkeep        ← Carpeta donde se guardan CSVs
```

---

## FASE 1 — Motor Criptográfico (`src/crypto-core.js`)

### Contexto de la fase

Este módulo es la base de todo el sistema. Implementa el criptosistema de **Paillier** y la **ZKP no interactiva tipo Schnorr/Sigma** (variante de Taylor-Fox para votación con k preferencias). No depende de ningún otro módulo del proyecto. Se usa como módulo ES (`export`/`import`).

La ZKP permite probar que un voto cifrado pertenece al conjunto de votos válidos `buildValidSet(n, k)` sin revelar el voto en claro. La variante no interactiva usa el truco de Fiat-Shamir con SHA-256 como oráculo aleatorio.

### Parámetros criptográficos fijos

| Parámetro | Valor |
|-----------|-------|
| Tamaño de clave | 512 bits y 1024 bits (configurable al generar) |
| Función hash | SHA-256 via `window.crypto.subtle` |
| Exponente público e | Estándar Paillier (e = n, donde n = p·q) |
| Conjunto válido | `buildValidSet(n, k)` — combinatoria |

### Fórmula del conjunto de votos válidos

```
votos_validos(n, k) = 1 + Σ C(n,i)  para i = 0 hasta k
```

Donde `C(n, i)` es el coeficiente binomial ("n sobre i"). Para k=1, n=4: C(4,0)+C(4,1) = 1+4 = 5 votos válidos.

### Requerimientos de la Fase 1

1. **No usar librerías externas** — solo `BigInt` nativo y `SubtleCrypto`.
2. Todas las funciones deben ser `async` donde usen `SubtleCrypto`.
3. Exportar cada función individualmente con `export`.
4. Las claves deben generarse con primos aleatorios criptográficamente seguros.
5. `zkpGenerate` debe producir una prueba no interactiva usando Fiat-Shamir con SHA-256.
6. `zkpVerify` debe ser determinista dado el mismo ciphertext y proof.
7. Incluir `buildValidSet(n, k)` que retorne un array de BigInt representando votos válidos.
8. Manejar correctamente la aritmética modular con BigInt (potencia modular, inverso modular).
9. El módulo debe funcionar en Chrome, Firefox, Edge, Opera y Brave (ES2020).

### API a implementar

```javascript
// Genera un par de claves Paillier de `bits` bits (512 o 1024)
// Retorna: { publicKey: { n, g, n2 }, privateKey: { lambda, mu, n2 } }
async function paillierKeyGen(bits)

// Cifra el mensaje m (BigInt) con la clave pública
// Retorna: BigInt (ciphertext)
async function paillierEncrypt(m, publicKey)

// Descifra el ciphertext c con la clave privada
// Retorna: BigInt (plaintext)
function paillierDecrypt(c, privateKey)

// Genera la prueba ZKP no interactiva de que `vote` pertenece a `validSet`
// vote: BigInt, validSet: BigInt[], publicKey: objeto
// Retorna: { ciphertext, proof: { challenge, responses[] } }
async function zkpGenerate(vote, validSet, publicKey)

// Verifica la prueba ZKP
// Retorna: boolean
async function zkpVerify(ciphertext, proof, validSet, publicKey)

// Construye el conjunto de votos válidos para n candidatos y k preferencias máximas
// Retorna: BigInt[] (todos los enteros que representan combinaciones válidas)
function buildValidSet(n, k)
```

### Helpers internos requeridos

```javascript
// Potencia modular: base^exp mod mod
function modPow(base, exp, mod)  // → BigInt

// Inverso modular: a^(-1) mod m (algoritmo extendido de Euclides)
function modInverse(a, m)  // → BigInt

// Coeficiente binomial C(n, k)
function binomialCoeff(n, k)  // → BigInt

// Genera un primo aleatorio seguro de `bits` bits
async function generatePrime(bits)  // → BigInt

// Hash SHA-256 de un string, retorna BigInt
async function hashToBigInt(str)  // → BigInt
```

### Comportamiento esperado (para validar)

```
paillierKeyGen(512) → claves en ~200-500ms en Chrome
paillierEncrypt(42n, pk) → cifrado en ~10-50ms
paillierDecrypt(paillierEncrypt(42n, pk), sk) → 42n
buildValidSet(4, 1) → [0n, 1n, 2n, 3n, 4n]  // 5 elementos: voto nulo + 4 candidatos
buildValidSet(4, 2) → 11 elementos (1 + C(4,1) + C(4,2) = 1+4+6)
zkpVerify(cipher, proof, validSet, pk) → true si el voto es válido
```

---

## FASE 2 — Motor de Benchmark (`src/benchmark.js`)

### Contexto de la fase

Este módulo usa `crypto-core.js` para ejecutar suites de prueba sistemáticas. Itera sobre una matriz de configuraciones `(n, k)`, ejecuta múltiples iteraciones por configuración y recopila estadísticas de latencia. Se comunica con el dashboard a través de callbacks/eventos para actualizar el progreso en tiempo real.

**Dependencias:** `src/crypto-core.js` (debe estar disponible como módulo ES).

### Matriz de configuraciones a medir

| n (candidatos) | k (preferencias máx.) | Nota |
|---|---|---|
| 2, 4, 8, 16, 32, 64 | 1 | Crecimiento lineal |
| 4, 8, 16, 32 | 2 | Crecimiento cuadrático |
| 4, 8, 16, 24 | 3 | Crecimiento cúbico/exponencial |
| 8, 12, 16 | 4 | Explosión combinatoria |

### Métricas a recopilar por escenario

| Métrica | Descripción |
|---------|-------------|
| `n` | Número de candidatos |
| `k` | Preferencias máximas por voto |
| `validSetSize` | `\|buildValidSet(n,k)\|` — tamaño del conjunto |
| `t_enc` | Tiempo de cifrado Paillier base en ms (mediana) |
| `t_zkp` | Tiempo de generación de prueba ZKP en ms (mediana) |
| `t_total` | `t_enc + t_zkp` en ms (mediana) |
| `t_enc_min/max` | Rango de cifrado |
| `t_zkp_min/max` | Rango de ZKP |
| `iterations` | Número de iteraciones ejecutadas |
| `keyBits` | Tamaño de clave usado (512 o 1024) |
| `browser` | Nombre del navegador detectado |
| `engine` | Motor JS detectado |
| `timestamp` | ISO 8601 del momento de la prueba |

### Requerimientos de la Fase 2

1. **No bloquear el hilo principal** — usar `await` y ceder con `setTimeout(0)` entre iteraciones para que la UI pueda actualizarse.
2. Soporte para **timeout por escenario** — si un escenario supera un tiempo límite configurable (default: 5 minutos), marcarlo como `"timeout"` y continuar.
3. Función de **cancelación** — el usuario debe poder detener el benchmark en cualquier momento.
4. Callbacks de progreso para que el dashboard pueda actualizar la UI.
5. Usar `performance.now()` para medición de alta resolución (no `Date.now()`).
6. Calcular mediana, no media, para robustez frente a outliers del primer ciclo de JIT.
7. Exportar resultados en formato CSV-ready (array de objetos planos).
8. Detectar automáticamente el navegador y motor JS.

### API a implementar

```javascript
// Configuración del benchmark
const DEFAULT_CONFIG = {
  keyBits: 1024,          // 512 o 1024
  iterations: 30,          // por escenario
  timeoutMs: 300_000,      // 5 minutos por escenario
  warmupIterations: 2,     // iteraciones de calentamiento (no se miden)
};

// Ejecuta la suite completa de benchmarks
// onProgress: función llamada en cada iteración con { scenario, iteration, partialResult }
// onScenarioComplete: llamada al terminar cada escenario con el resultado final
// Retorna: Promise<BenchmarkResult[]>
async function runFullSuite(config, onProgress, onScenarioComplete)

// Ejecuta un solo escenario (n, k) con `iterations` repeticiones
// Retorna: ScenarioResult
async function runScenario(n, k, config, onProgress)

// Cancela el benchmark en curso (si lo hay)
function cancelBenchmark()

// Detecta el navegador actual
// Retorna: { browser: string, engine: string }
function detectBrowser()

// Convierte array de ScenarioResult a string CSV
function resultsToCSV(results)  // → string

// Genera nombre de archivo sugerido para el CSV
function suggestFilename()  // → "resultados_chrome_1024bits_2026-05-12.csv"
```

### Estructura de ScenarioResult

```javascript
{
  n: 16,
  k: 2,
  validSetSize: 137,
  t_enc: 62.4,        // mediana en ms
  t_zkp: 930.1,       // mediana en ms  
  t_total: 992.5,     // mediana en ms
  t_enc_min: 58.1,
  t_enc_max: 71.3,
  t_zkp_min: 880.2,
  t_zkp_max: 1050.4,
  iterations: 30,
  keyBits: 1024,
  browser: "Chrome",
  engine: "V8",
  timestamp: "2026-05-12T10:30:00.000Z",
  status: "ok"  // o "timeout" o "error"
}
```

### Notas de implementación

- El primer ciclo de JIT suele ser 2-5x más lento — las `warmupIterations` deben ejecutarse antes de empezar a medir.
- Los escenarios con k≥3 y n≥16 pueden tardar decenas de minutos; el timeout es crítico.
- Usar `queueMicrotask` o `setTimeout(0)` al menos una vez por iteración para no congelar la UI.

---

## FASE 3 — Dashboard (`index.html` + `src/charts.js`)

### Contexto de la fase

Es la interfaz completa del sistema: permite configurar y lanzar benchmarks, muestra el progreso en tiempo real, presenta las tablas y gráficas de resultados, y exporta los datos. Es un archivo HTML estático sin servidor, que carga los módulos ES directamente.

**Dependencias:**
- `src/crypto-core.js` (Fase 1)
- `src/benchmark.js` (Fase 2)
- `Chart.js` v4 desde CDN (`https://cdn.jsdelivr.net/npm/chart.js`)

### Requerimientos de la Fase 3

1. **Un solo archivo HTML** (`index.html`) más un `src/charts.js` auxiliar para la lógica de gráficas.
2. Diseño limpio y funcional — no necesita ser bonito, pero sí usable. Puede usar CSS inline o un `<style>` en el `<head>`.
3. Sin frameworks JavaScript (no React, no Vue, no jQuery).
4. Todos los scripts cargados como módulos ES (`type="module"`).
5. Funcionar correctamente con `file://` (sin servidor local).
6. La tabla de resultados debe actualizarse en tiempo real conforme se completan escenarios.
7. Las gráficas se generan/actualizan solo al terminar la suite completa.
8. Exportar CSV con un clic que dispare la descarga del archivo.
9. Exportar cada gráfica como PNG con un botón por gráfica.
10. El estado de "en ejecución" debe bloquear el botón de inicio y mostrar un botón de cancelar.

### Componentes de la interfaz

#### Panel de configuración

```
[ Tamaño de clave: (•) 512 bits  ( ) 1024 bits ]
[ Iteraciones por escenario: [30] ]
[ Timeout por escenario: [300] segundos ]
[ Modo: (•) Suite completa  ( ) Escenario individual: n=[16] k=[2] ]

[ EJECUTAR BENCHMARK ]  [ CANCELAR ]
```

#### Panel de progreso

```
Escenario actual: n=16, k=2 (scenario 8 de 19)
Iteración: 22/30
████████████████░░░░  78%

[ Escenario anterior: n=8, k=2 → t_total=512ms ✓ ]
```

#### Tabla de resultados en vivo

Columnas: `n | k | |V| | t_enc(ms) | t_zkp(ms) | t_total(ms) | Estado`

Las filas se añaden conforme terminan los escenarios. Colorear filas por zona de viabilidad:
- Verde: t_total < 3000ms
- Amarillo: 3000ms ≤ t_total < 180000ms
- Rojo: t_total ≥ 180000ms o timeout

#### Gráficas (`src/charts.js`)

Implementar las siguientes 4 gráficas con Chart.js:

| ID | Tipo | Eje X | Eje Y | Series |
|----|------|-------|-------|--------|
| `chart-latency-n` | Líneas | n (candidatos) | t_total (ms) | Una línea por k=1,2,3 |
| `chart-latency-k` | Líneas | k (preferencias) | t_total (ms) | Una línea por n=8,16,32 |
| `chart-stacked` | Barras apiladas | escenario (n,k) | ms | t_enc + t_zkp |
| `chart-heatmap` | Heatmap (simulado con canvas) | n | k | t_total con gradiente de color |

Para el heatmap, implementarlo manualmente con `<canvas>` ya que Chart.js no tiene heatmap nativo. Usar gradiente: verde (rápido) → amarillo → rojo (lento o timeout).

#### Panel de exportación

```
[ EXPORTAR CSV ]    ← descarga resultados_chrome_1024bits_2026-05-12.csv
[ PNG: Gráfica 1 ]  [ PNG: Gráfica 2 ]  [ PNG: Gráfica 3 ]  [ PNG: Heatmap ]
```

### API de `src/charts.js`

```javascript
// Inicializa los 4 contenedores de gráficas (crea los <canvas>)
function initCharts(containerElement)

// Actualiza todas las gráficas con los datos actuales
// results: ScenarioResult[]
function updateCharts(results)

// Exporta una gráfica específica como PNG y dispara la descarga
// chartId: 'latency-n' | 'latency-k' | 'stacked' | 'heatmap'
function exportChartAsPNG(chartId, filename)

// Destruye las instancias de Chart.js (para reiniciar)
function destroyCharts()
```

### Detección automática del navegador

El dashboard debe mostrar en el encabezado:
```
Navegador detectado: Chrome 124 (V8)
Fecha/hora: 2026-05-12 10:30:00
```

---

## Notas transversales para todas las fases

### Sobre la aritmética BigInt en JavaScript

- `BigInt` no soporta operadores mixtos con `Number` — siempre castear explícitamente.
- `Math.random()` no funciona con `BigInt` — usar `crypto.getRandomValues()`.
- La potencia modular (`modPow`) es la operación más costosa — es el cuello de botella de Paillier.
- Para generar primos, implementar Miller-Rabin con al menos 20 rondas.

### Sobre la ZKP no interactiva

El esquema a implementar es una **prueba Sigma de pertenencia a conjunto** (OR-composition), transformada en no interactiva con Fiat-Shamir:

1. Para cada elemento `v_i` del `validSet` de tamaño `s`:
   - Si `v_i == vote` (el voto real): generar commitment real con `r` aleatorio.
   - Si `v_i != vote`: simular commitment con challenge y response aleatorios.
2. El challenge global `e = H(ciphertext || c_0 || c_1 || ... || c_{s-1})` donde `H` = SHA-256.
3. El challenge del voto real `e_j = e XOR e_0 XOR ... XOR e_{j-1} XOR e_{j+1} XOR ...`.
4. La proof contiene: `{ challenges: [e_0,...,e_{s-1}], responses: [r_0,...,r_{s-1}] }`.

### Sobre compatibilidad entre navegadores

- `SubtleCrypto` requiere contexto seguro (HTTPS o localhost) — pero con `file://` también funciona en la mayoría de navegadores modernos.
- `BigInt` ES2020 está soportado en Chrome 67+, Firefox 68+, Edge 79+.
- Los módulos ES (`type="module"`) requieren Chrome 61+, Firefox 60+, Edge 79+.

### Orden recomendado de implementación

```
Fase 1 (crypto-core.js)
  → Validar con prueba manual en consola del navegador
  → Verificar: decrypt(encrypt(m)) === m
  → Verificar: zkpVerify(zkpGenerate(vote, ...)) === true
  
Fase 2 (benchmark.js)
  → Probar con config reducida (2 iteraciones, solo n=4,k=1)
  → Verificar que el CSV generado tiene todas las columnas
  
Fase 3 (index.html + charts.js)
  → Construir primero la UI estática con datos hardcodeados
  → Conectar con benchmark.js
  → Añadir exportación al final
```
