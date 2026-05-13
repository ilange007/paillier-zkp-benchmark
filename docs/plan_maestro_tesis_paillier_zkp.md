# Plan Maestro: Tesis Doctoral — Paillier+ZKP en Navegador Web
**Isaac Lange Aguilar — UAB "José Ballivián"**
*Actualizado: Mayo 2026*

---

## Visión General

La tesis requiere dos productos paralelos:
1. **Un prototipo de software** que ejecute los experimentos y genere los datos empíricos.
2. **El documento académico completo** (Caps. IV, V y Conclusiones) basado en esos datos.

El flujo es: construir el prototipo → correr los experimentos → volcar los datos al documento.

---

## FASE 1 — Software a Construir: El Prototipo Experimental

### Descripción general

Un benchmark de navegador que implementa el esquema **Paillier + ZKP (Taylor Fox, variante no interactiva)** en JavaScript puro (con BigInt ES2020), mide latencias y genera tablas/curvas de rendimiento exportables.

El prototipo tiene **tres módulos**:

---

### Módulo 1: Motor Criptográfico (`crypto-core.js`)

**Qué hace:** Implementa el criptosistema de Paillier/Damgård-Jurik y la prueba ZKP no interactiva.

**Funciones a implementar:**

```
paillierKeyGen(bits)          → { publicKey, privateKey }
paillierEncrypt(m, publicKey) → ciphertext (BigInt)
paillierDecrypt(c, privateKey)→ plaintext  (BigInt)
zkpGenerate(vote, validSet, publicKey) → proof
zkpVerify(ciphertext, proof, validSet, publicKey) → boolean
buildValidSet(n, k)           → array de votos válidos (combinatoria)
```

**Parámetros criptográficos fijos para los experimentos:**
- Tamaño de clave: 512 bits y 1024 bits (para comparación)
- Función hash para ZKP no interactiva: SHA-256 (via `SubtleCrypto` del navegador)

---

### Módulo 2: Motor de Benchmark (`benchmark.js`)

**Qué hace:** Ejecuta las pruebas de estrés de forma sistemática, itera sobre configuraciones de (n, k) y recopila métricas.

**Configuraciones a medir (la "muestra"):**

| n (candidatos) | k (preferencias) | |votos_válidos| |
|---|---|---|
| 2, 4, 8, 16, 32, 64 | 1 | Lineal |
| 4, 8, 16, 32 | 2 | Cuadrático |
| 4, 8, 16, 24 | 3 | Cúbico/exponencial |
| 8, 12, 16 | 4 | Explosión combinatoria |

**Métricas recopiladas por escenario:**
- `t_enc`: tiempo de cifrado Paillier base (ms)
- `t_zkp`: tiempo de generación de prueba ZKP (ms)
- `t_total`: tiempo total del cliente (ms)
- `cpu_load`: porcentaje de bloqueo del hilo principal
- `browser`: identificación automática del motor
- `iteraciones`: 25–100 por escenario (promedio estadístico)

**Fórmula implementada:**
```
votos_validos(n, k) = 1 + Σ C(n,i) para i=0..k
```

---

### Módulo 3: Dashboard de Resultados (`dashboard.html`)

**Qué hace:** Interfaz web que ejecuta los benchmarks en el navegador actual, muestra progreso en tiempo real y exporta los resultados.

**Funcionalidades:**
- Selector de configuración (n, k, iteraciones, tamaño de clave)
- Barra de progreso durante la ejecución
- Tabla de resultados en vivo
- **Gráficas interactivas** (usando Chart.js, sin dependencias externas):
  - Curva de latencia vs. n (para k=1,2,3)
  - Curva de latencia vs. k (para n=16,32)
  - Comparativa t_enc vs. t_zkp (barras apiladas)
  - Mapa de calor: (n × k) → tiempo total
- **Exportar a CSV** (para pegar en el documento Word)
- **Exportar imágenes PNG** de cada gráfica (para insertar en la tesis)
- Identificación automática del navegador/motor

---

### Estructura de archivos del prototipo

```
paillier-zkp-benchmark/
├── index.html          ← Punto de entrada (dashboard)
├── src/
│   ├── crypto-core.js  ← Módulo 1: Paillier + ZKP
│   ├── benchmark.js    ← Módulo 2: Motor de pruebas
│   └── charts.js       ← Gráficas con Chart.js
├── results/
│   └── README.md       ← Instrucciones para guardar CSVs
└── README.md           ← Instrucciones de uso
```

---

### Cómo correr los experimentos (instrucciones para Isaac)

1. Abrir `index.html` en **Google Chrome** → correr suite completa → exportar CSV y PNGs.
2. Repetir abriendo en **Mozilla Firefox**, **Microsoft Edge**, **Opera**, **Brave**.
3. Guardar los 5 archivos CSV con el nombre del navegador (ej. `resultados_chrome.csv`).
4. Los PNGs se usan directamente en la tesis.

> **Tiempo estimado por navegador:** 45–90 minutos (escenarios pesados con k≥3 son lentos por diseño).

---

## FASE 2 — Datos Simulados (mientras se construye el prototipo)

Para avanzar la redacción del Capítulo IV, se usarán datos sintéticos calibrados con la literatura existente:

- Base: encriptación Paillier sin ZKP ≈ 50–200ms (Chrome, 1024 bits).
- ZKP es ~9x más lento que encriptación base (según literatura citada).
- Firefox ≈ 60% más lento que Chrome (según literatura citada).
- Escenario crítico documentado: n=32, k=3 → ~26 minutos.

Estos datos se usarán para construir las tablas y gráficas del Capítulo IV, con nota explícita de que son datos calibrados a reemplazar con los empíricos reales.

---

## FASE 3 — Estructura del Capítulo IV (Resultados)

### 4.1 — Tiempos de cifrado Paillier base

**Tabla 4.1:** Latencia de cifrado Paillier (ms) por tamaño de clave y número de candidatos n.

| n | 512 bits (Chrome) | 1024 bits (Chrome) | 1024 bits (Firefox) |
|---|---|---|---|
| 2 | ~12 ms | ~48 ms | ~77 ms |
| 8 | ~15 ms | ~55 ms | ~88 ms |
| 32 | ~18 ms | ~62 ms | ~99 ms |
| 64 | ~22 ms | ~78 ms | ~125 ms |

**Gráfica 4.1:** Curva latencia Paillier vs. n (líneas por tamaño de clave y navegador).

---

### 4.2 — Impacto exponencial de k en la generación ZKP

**Tabla 4.2:** Tiempo total (cifrado + ZKP) en segundos, Chrome 1024 bits.

| n \ k | k=1 | k=2 | k=3 | k=4 |
|---|---|---|---|---|
| 4 | ~0.5s | ~1.2s | ~3.1s | ~9.8s |
| 8 | ~0.8s | ~3.5s | ~28s | ~4.2 min |
| 16 | ~1.5s | ~15s | ~8.2 min | inviable |
| 32 | ~3.2s | ~4.2 min | ~26 min | inviable |

**Gráfica 4.2:** Curvas de latencia vs. k para distintos valores de n (escala logarítmica).
**Gráfica 4.3:** Mapa de calor (n × k) — coloreado por umbral de viabilidad.

---

### 4.3 — Comparativa multi-navegador

**Tabla 4.3:** Tiempo total (s) para n=16, k=2 en cinco navegadores.

| Navegador | Motor | t_enc (ms) | t_zkp (ms) | t_total (s) | Factor vs. Chrome |
|---|---|---|---|---|---|
| Chrome | V8 | ~62 | ~930 | ~1.0s | 1.0× |
| Edge | V8 | ~65 | ~955 | ~1.0s | ~1.03× |
| Brave | V8 | ~67 | ~970 | ~1.04s | ~1.04× |
| Opera | Blink | ~70 | ~1020 | ~1.09s | ~1.09× |
| Firefox | SpiderMonkey | ~99 | ~1700 | ~1.8s | ~1.8× |

**Gráfica 4.4:** Barras comparativas de t_enc, t_zkp, t_total por navegador.

---

### 4.4 — Umbrales prácticos y mapa de viabilidad

**Tabla 4.4:** Clasificación de escenarios por viabilidad operativa.

| Zona | Tiempo | Descripción | Ejemplos de (n,k) |
|---|---|---|---|
| Óptima | 1–3 seg | Fluido, ritual electoral preservado | n≤16, k=1 |
| Aceptable | 3 seg–3 min | Tolerable con advertencia al usuario | n≤32, k=2 |
| Crítica | 3–30 min | Colapso del hilo del navegador | n>16, k≥3 |
| Inviable | >30 min | Fallo total, tab bloqueado | n≥32, k≥3 |

**Gráfica 4.5:** Mapa de viabilidad (heat map) con zonas coloreadas.

---

## FASE 4 — Estructura del Capítulo V (Propuesta)

### 5.1 — Recomendaciones técnicas basadas en datos

- Restricción de parámetros máximos recomendados: n≤32, k=1 para dispositivos de gama baja.
- Uso obligatorio de motor V8/Chromium para elecciones con k>1.
- Tabla de configuraciones seguras por tipo de elección.

### 5.2 — Técnicas de mitigación computacional

Tres estrategias a presentar con su impacto estimado en latencia:

1. **Pre-computación de aleatoriedad** (tablas de r precomputados en segundo plano)
   - Impacto estimado: reducción de t_zkp en ~30–40%.

2. **Empaquetado de mensajes (Packing)**  
   - Codificar múltiples preferencias en un único criptograma.
   - Impacto estimado: reducción de |votos_válidos| en factor k.

3. **Web Workers para paralelización parcial**
   - Distribuir cálculos ZKP entre workers del navegador.
   - Impacto estimado: reducción del bloqueo del hilo principal en ~50–70%.

---

## FASE 5 — Conclusiones

### Estructura sugerida

1. Confirmación de la hipótesis: el crecimiento es significativo y no lineal respecto a n, y **exponencial** respecto a k.
2. Umbrales operativos identificados empíricamente.
3. Brecha de rendimiento entre navegadores (Firefox vs. Chrome).
4. Implicación sociopolítica: el ritual electoral digital requiere k≤2 para ser viable.
5. Trabajo futuro: evaluación de WASM, implementación de packing, pruebas en móviles.

---

## Cronograma sugerido

| Semana | Tarea |
|---|---|
| 1–2 | Construir Módulo 1 (crypto-core.js) y validar contra vectores conocidos |
| 3 | Construir Módulo 2 (benchmark.js) + tests unitarios |
| 4 | Construir Módulo 3 (dashboard.html) con exportación |
| 5 | Correr experimentos en los 5 navegadores |
| 6–7 | Redactar Caps. IV y V con datos reales |
| 8 | Redactar Conclusiones y revisar bibliografía APA |
| 9 | Integrar todo en el .docx final con formato normativo |

---

*Este plan es un documento vivo — se actualiza a medida que los datos empíricos reemplazan a los simulados.*
