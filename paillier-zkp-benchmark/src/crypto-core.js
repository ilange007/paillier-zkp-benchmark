// crypto-core.js — Paillier + ZKP set-membership proof (Fase 1)
// ES2020 module — no external dependencies — BigInt + SubtleCrypto only

// ── Internal helpers ──────────────────────────────────────────────────────────

function modPow(base, exp, mod) {
  if (mod === 1n) return 0n;
  let result = 1n;
  base = ((base % mod) + mod) % mod;
  while (exp > 0n) {
    if (exp & 1n) result = result * base % mod;
    base = base * base % mod;
    exp >>= 1n;
  }
  return result;
}

function modInverse(a, m) {
  let [old_r, r] = [((a % m) + m) % m, m];
  let [old_s, s] = [1n, 0n];
  while (r !== 0n) {
    const q = old_r / r;
    [old_r, r] = [r, old_r - q * r];
    [old_s, s] = [s, old_s - q * s];
  }
  if (old_r !== 1n) throw new Error(`modInverse: no inverse for ${a} mod ${m}`);
  return ((old_s % m) + m) % m;
}

function gcd(a, b) {
  a = a < 0n ? -a : a;
  b = b < 0n ? -b : b;
  while (b !== 0n) [a, b] = [b, a % b];
  return a;
}

function lcm(a, b) {
  return (a / gcd(a, b)) * b;
}

function binomialCoeff(n, k) {
  const N = BigInt(n), K = BigInt(k);
  if (K > N || K < 0n) return 0n;
  if (K === 0n || K === N) return 1n;
  const kk = K > N - K ? N - K : K;
  let result = 1n;
  for (let i = 0n; i < kk; i++) {
    result = result * (N - i) / (i + 1n);
  }
  return result;
}

function _bytesToBigInt(arr) {
  let r = 0n;
  for (const b of arr) r = (r << 8n) | BigInt(b);
  return r;
}

// Uniform random BigInt in [0, max) — rejection sampling, no modular bias
function _randBelow(max) {
  if (max <= 0n) throw new Error('max must be positive');
  const bits = max.toString(2).length;
  const bytes = Math.ceil(bits / 8);
  const shift = BigInt(bytes * 8 - bits);
  let r;
  do {
    const arr = new Uint8Array(bytes);
    crypto.getRandomValues(arr);
    r = _bytesToBigInt(arr) >> shift;
  } while (r >= max);
  return r;
}

// Random BigInt with exactly `bits` bits (MSB = 1, LSB = 1 for prime candidates)
function _randBits(bits) {
  const bytes = Math.ceil(bits / 8);
  const arr = new Uint8Array(bytes);
  crypto.getRandomValues(arr);
  const excess = bytes * 8 - bits;
  arr[0] = (arr[0] & (0xff >> excess)) | (0x80 >> excess);
  arr[bytes - 1] |= 0x01;
  return _bytesToBigInt(arr);
}

// Miller-Rabin primality test, 20 rounds
function _isPrime(n, rounds = 20) {
  if (n < 2n) return false;
  if (n === 2n || n === 3n) return true;
  if (n % 2n === 0n) return false;
  let r = 0n, d = n - 1n;
  while (d % 2n === 0n) { d >>= 1n; r++; }
  outer: for (let i = 0; i < rounds; i++) {
    const a = _randBelow(n - 4n) + 2n;
    let x = modPow(a, d, n);
    if (x === 1n || x === n - 1n) continue;
    for (let j = 1n; j < r; j++) {
      x = x * x % n;
      if (x === n - 1n) continue outer;
    }
    return false;
  }
  return true;
}

async function generatePrime(bits) {
  while (true) {
    const candidate = _randBits(bits);
    if (_isPrime(candidate)) return candidate;
  }
}

async function hashToBigInt(str) {
  const buf = await window.crypto.subtle.digest(
    'SHA-256',
    new TextEncoder().encode(str)
  );
  return _bytesToBigInt(new Uint8Array(buf));
}

// ── Paillier ──────────────────────────────────────────────────────────────────

// Retorna: { publicKey: { n, g, n2 }, privateKey: { lambda, mu, n2, n } }
export async function paillierKeyGen(bits = 1024) {
  let p, q;
  do {
    [p, q] = await Promise.all([generatePrime(bits >> 1), generatePrime(bits >> 1)]);
  } while (p === q);

  const n = p * q;
  const n2 = n * n;
  // Simplified Paillier: g = n+1 → g^m = 1+nm (mod n²) by binomial theorem
  const g = n + 1n;
  const lambda = lcm(p - 1n, q - 1n);
  // With g = n+1: L(g^λ mod n²) = λ, so μ = λ⁻¹ mod n
  const mu = modInverse(lambda, n);

  return {
    publicKey:  { n, g, n2 },
    privateKey: { lambda, mu, n2, n }
  };
}

// Retorna: BigInt (ciphertext)
export async function paillierEncrypt(m, publicKey) {
  const { n, g, n2 } = publicKey;
  let r;
  do { r = _randBelow(n - 1n) + 1n; } while (gcd(r, n) !== 1n);
  return modPow(g, m, n2) * modPow(r, n, n2) % n2;
}

// Retorna: BigInt (plaintext)
export function paillierDecrypt(c, privateKey) {
  const { lambda, mu, n2, n } = privateKey;
  // L(x) = (x-1)/n;  decrypt = L(c^λ mod n²) · μ mod n
  const u = modPow(c, lambda, n2);
  return (u - 1n) / n * mu % n;
}

// ── Valid vote set ────────────────────────────────────────────────────────────

// buildValidSet(4,1) → [0n,1n,2n,3n,4n]  (size = Σ C(n,i) for i=0..k)
// Votes are mapped to consecutive integers: 0 = null, then single-pref, double-pref, etc.
export function buildValidSet(n, k) {
  let total = 0n;
  for (let i = 0; i <= k; i++) total += binomialCoeff(n, i);
  return Array.from({ length: Number(total) }, (_, i) => BigInt(i));
}

// ── ZKP: OR-composition Sigma proof, Fiat-Shamir transform ───────────────────
//
// Proves that `ciphertext` encrypts some value in `validSet` without revealing which one.
// Scheme: for each v_i in validSet define c_i = ciphertext · g^{-v_i} mod n²
// The real index j satisfies c_j = r^n mod n² (an nth power).
// We use an OR-proof: we know an nth root of exactly one c_i.

// Retorna: { ciphertext: BigInt, proof: { challenges: BigInt[], responses: BigInt[] } }
export async function zkpGenerate(vote, validSet, publicKey) {
  const { n, g, n2 } = publicKey;
  const s = validSet.length;
  const j = validSet.findIndex(v => v === vote);
  if (j === -1) throw new Error('zkpGenerate: vote not in validSet');

  // Encrypt with explicit randomness r (needed for the real response)
  let r;
  do { r = _randBelow(n - 1n) + 1n; } while (gcd(r, n) !== 1n);
  const ciphertext = modPow(g, vote, n2) * modPow(r, n, n2) % n2;

  // c_i = ciphertext · g^{-v_i} mod n²  (equals r^n mod n² when i == j)
  const ci = validSet.map(vi => ciphertext * modInverse(modPow(g, vi, n2), n2) % n2);

  const challenges  = new Array(s);
  const responses   = new Array(s);
  const commitments = new Array(s);

  // Simulate all entries except j: pick random (e_i, s_i) and back-compute a_i
  // Invariant: s_i^n ≡ a_i · c_i^{e_i} (mod n²)
  for (let i = 0; i < s; i++) {
    if (i === j) continue;
    const ei = _randBelow(1n << 256n);
    const si = _randBelow(n - 1n) + 1n;
    commitments[i] = modPow(si, n, n2) * modInverse(modPow(ci[i], ei, n2), n2) % n2;
    challenges[i]  = ei;
    responses[i]   = si;
  }

  // Real commitment for j: a_j = t^n mod n², keeping t secret
  let t;
  do { t = _randBelow(n - 1n) + 1n; } while (gcd(t, n) !== 1n);
  commitments[j] = modPow(t, n, n2);

  // Fiat-Shamir: global challenge e = H(ciphertext, a_0, …, a_{s-1})
  const e = await hashToBigInt([ciphertext, ...commitments].join(','));

  // Real challenge: e_j = e XOR e_0 XOR … (all except j) — ensures XOR = e
  let ej = e;
  for (let i = 0; i < s; i++) if (i !== j) ej ^= challenges[i];
  challenges[j] = ej;

  // Real response: s_j = t · r^{e_j} mod n
  // Note: (a + kn)^n ≡ a^n (mod n²), so reducing mod n before raising is valid
  responses[j] = t * modPow(r, ej, n) % n;

  return { ciphertext, proof: { challenges, responses } };
}

// Retorna: boolean
export async function zkpVerify(ciphertext, proof, validSet, publicKey) {
  const { n, g, n2 } = publicKey;
  const { challenges, responses } = proof;
  const s = validSet.length;
  if (!Array.isArray(challenges) || !Array.isArray(responses)) return false;
  if (challenges.length !== s || responses.length !== s) return false;

  // Reconstruct commitments: a_i = s_i^n · (c_i^{e_i})^{-1} mod n²
  const commitments = new Array(s);
  for (let i = 0; i < s; i++) {
    const ci = ciphertext * modInverse(modPow(g, validSet[i], n2), n2) % n2;
    commitments[i] = modPow(responses[i], n, n2) * modInverse(modPow(ci, challenges[i], n2), n2) % n2;
  }

  // Recompute Fiat-Shamir challenge and verify XOR relationship
  const e = await hashToBigInt([ciphertext, ...commitments].join(','));
  let xorAll = 0n;
  for (const ei of challenges) xorAll ^= ei;
  return e === xorAll;
}
