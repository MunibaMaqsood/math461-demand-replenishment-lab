/* ============================================================
   core.js  -  numerical engine, no DOM.
   Everything here is implemented from scratch (no ML library):
   ridge regression (normal equation + gradient descent),
   Holt-Winters smoothing, error metrics, rolling-origin CV,
   inverse normal CDF, EOQ, and an inventory simulator.
   ============================================================ */
(function (root) {
'use strict';

const DAY = 864e5;
const M = 7;                       // seasonal period (weekly)
const EXT = 120;                   // days of future calendar we can forecast into

/* ---------- random numbers (seeded, so results are reproducible) ---------- */
function mulberry32(a) {
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function randn(rng) {
  let u = 0, v = 0;
  while (u === 0) u = rng();
  while (v === 0) v = rng();
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
}

/* ---------- small statistics helpers ---------- */
const sum = a => { let s = 0; for (let i = 0; i < a.length; i++) s += a[i]; return s; };
const mean = a => a.length ? sum(a) / a.length : NaN;
function sd(a) {
  if (a.length < 2) return 0;
  const m = mean(a); let s = 0;
  for (let i = 0; i < a.length; i++) s += (a[i] - m) * (a[i] - m);
  return Math.sqrt(s / (a.length - 1));
}
function median(a) {
  if (!a.length) return NaN;
  const b = Array.from(a).sort((x, y) => x - y), n = b.length;
  return n % 2 ? b[(n - 1) / 2] : (b[n / 2 - 1] + b[n / 2]) / 2;
}
function quantile(a, q) {
  const b = Array.from(a).sort((x, y) => x - y);
  if (!b.length) return NaN;
  const pos = (b.length - 1) * q, lo = Math.floor(pos), hi = Math.ceil(pos);
  return b[lo] + (b[hi] - b[lo]) * (pos - lo);
}
function skewness(a) {
  const m = mean(a), s = sd(a); if (!s) return 0;
  let t = 0; for (const x of a) t += Math.pow((x - m) / s, 3);
  return t / a.length;
}

/* Standard normal: cdf via Abramowitz-Stegun 7.1.26, inverse via Acklam's rational approximation */
function normCdf(x) {
  const t = 1 / (1 + 0.3275911 * Math.abs(x) / Math.SQRT2);
  const y = 1 - (((((1.061405429 * t - 1.453152027) * t) + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t * Math.exp(-x * x / 2);
  return 0.5 * (1 + (x >= 0 ? y : -y));
}
function normPdf(x) { return Math.exp(-x * x / 2) / Math.sqrt(2 * Math.PI); }
function normInv(p) {
  const a = [-3.969683028665376e+01, 2.209460984245205e+02, -2.759285104469687e+02, 1.383577518672690e+02, -3.066479806614716e+01, 2.506628277459239e+00];
  const b = [-5.447609879822406e+01, 1.615858368580409e+02, -1.556989798598866e+02, 6.680131188771972e+01, -1.328068155288572e+01];
  const c = [-7.784894002430293e-03, -3.223964580411365e-01, -2.400758277161838e+00, -2.549732539343734e+00, 4.374664141464968e+00, 2.938163982698783e+00];
  const d = [7.784695709041462e-03, 3.224671290700398e-01, 2.445134137142996e+00, 3.754408661907416e+00];
  const pl = 0.02425, ph = 1 - pl;
  let q, r;
  if (p <= 0) return -Infinity;
  if (p >= 1) return Infinity;
  if (p < pl) {
    q = Math.sqrt(-2 * Math.log(p));
    return (((((c[0] * q + c[1]) * q + c[2]) * q + c[3]) * q + c[4]) * q + c[5]) / ((((d[0] * q + d[1]) * q + d[2]) * q + d[3]) * q + 1);
  }
  if (p > ph) {
    q = Math.sqrt(-2 * Math.log(1 - p));
    return -(((((c[0] * q + c[1]) * q + c[2]) * q + c[3]) * q + c[4]) * q + c[5]) / ((((d[0] * q + d[1]) * q + d[2]) * q + d[3]) * q + 1);
  }
  q = p - 0.5; r = q * q;
  return (((((a[0] * r + a[1]) * r + a[2]) * r + a[3]) * r + a[4]) * r + a[5]) * q / (((((b[0] * r + b[1]) * r + b[2]) * r + b[3]) * r + b[4]) * r + 1);
}

/* ---------- dates ---------- */
const dow = (startMs, i) => new Date(startMs + i * DAY).getUTCDay();   // 0 = Sunday
function doy(ms) {
  const d = new Date(ms);
  return Math.round((Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()) - Date.UTC(d.getUTCFullYear(), 0, 0)) / DAY);
}
const isoDate = ms => new Date(ms).toISOString().slice(0, 10);

/* ============================================================
   1. SYNTHETIC DATA WITH KNOWN GROUND TRUTH
   ============================================================ */
const PRODUCTS = [
  { id: 'water', name: 'Bottled water, 6-pack', short: 'Water 6-pack', price: 3.2, base: 120, trend: 0.04, seed: 11,
    weekly: [1.05, 0.88, 0.88, 0.92, 0.98, 1.15, 1.14],
    season: d => 1 + 0.30 * Math.cos(2 * Math.PI * (d - 200) / 365.25),
    noise: mu => 0.12 * mu, promoLift: 0.35,
    blurb: 'Strong summer peak, busy weekends, steady growth.' },
  { id: 'notebook', name: 'Notebook A5', short: 'Notebook A5', price: 2.5, base: 40, trend: 0.008, seed: 23,
    weekly: [0.55, 1.2, 1.2, 1.15, 1.15, 1.1, 0.65],
    season: d => 1 + 0.30 * Math.cos(2 * Math.PI * (d - 240) / 365.25) + 0.12 * Math.cos(4 * Math.PI * (d - 20) / 365.25),
    noise: mu => 0.15 * mu, promoLift: 0.25,
    blurb: 'Back-to-school peaks, quiet weekends.' },
  { id: 'gloves', name: 'Winter gloves', short: 'Winter gloves', price: 9.0, base: 18, trend: -0.002, seed: 37,
    weekly: [1.1, 0.9, 0.9, 0.95, 1.0, 1.05, 1.1],
    season: d => 1 + 0.75 * Math.cos(2 * Math.PI * (d - 355) / 365.25),
    noise: mu => 1.3 * Math.sqrt(mu), promoLift: 0.4,
    blurb: 'Low, lumpy demand outside winter. Hard to forecast.' }
];

function generate(prodId, N, seed) {
  N = N || 730;
  const P = PRODUCTS.find(p => p.id === prodId) || PRODUCTS[0];
  const rng = mulberry32((seed || 42) + P.seed);
  const startMs = Date.UTC(2024, 11, 16);          // a Monday
  const total = N + EXT;
  const promo = new Uint8Array(total);
  const nWin = Math.round(total / 365 * 7);
  for (let k = 0; k < nWin; k++) {
    const s = Math.floor(rng() * (total - 6));
    for (let j = 0; j < 5; j++) promo[s + j] = 1;
  }
  const mu = new Float64Array(total), obs = new Float64Array(N), raw = new Float64Array(N);
  for (let i = 0; i < total; i++) {
    const d = doy(startMs + i * DAY);
    mu[i] = Math.max(0.5, (P.base + P.trend * i) * P.weekly[dow(startMs, i)] * P.season(d) * (1 + P.promoLift * promo[i]));
  }
  const injected = { missing: [], outlier: [] };
  for (let i = 0; i < N; i++) {
    const v = Math.max(0, Math.round(mu[i] + P.noise(mu[i]) * randn(rng)));
    obs[i] = v; raw[i] = v;
  }
  const rng2 = mulberry32(999 + P.seed);
  for (let i = 0; i < N; i++) {
    const u = rng2();
    if (u < 0.012) { raw[i] = NaN; injected.missing.push(i); }
    else if (u < 0.020) { raw[i] = Math.round(obs[i] * (2.5 + 1.5 * rng2()) + 5); injected.outlier.push(i); }
  }
  return { id: P.id, name: P.name, short: P.short, price: P.price, startMs, N, total, mu, obs, raw, promo, injected, synthetic: true, blurb: P.blurb };
}

/* Parse a CSV of date,demand rows into a daily series. */
function parseCsv(text) {
  const lines = text.split(/\r?\n/).map(l => l.trim()).filter(Boolean);
  if (lines.length < 2) throw new Error('The file needs a header row and at least one data row.');
  const sep = lines[0].includes(';') ? ';' : lines[0].includes('\t') ? '\t' : ',';
  const rows = lines.map(l => l.split(sep).map(c => c.trim().replace(/^"|"$/g, '')));
  let startRow = isNaN(Date.parse(rows[0][0])) ? 1 : 0;
  const byDay = new Map();
  for (let r = startRow; r < rows.length; r++) {
    const t = Date.parse(rows[r][0]);
    const v = parseFloat(rows[r][1]);
    if (isNaN(t)) continue;
    const day = Math.floor(t / DAY);
    if (!isFinite(v)) { if (!byDay.has(day)) byDay.set(day, NaN); continue; }
    byDay.set(day, (isFinite(byDay.get(day)) ? byDay.get(day) : 0) + v);
  }
  if (byDay.size < 120) throw new Error('Need at least 120 dated rows (found ' + byDay.size + ').');
  const days = Array.from(byDay.keys()).sort((a, b) => a - b);
  const first = days[0], last = days[days.length - 1];
  const N = last - first + 1;
  const raw = new Float64Array(N).fill(NaN);
  for (const d of days) raw[d - first] = byDay.get(d);
  const total = N + EXT;
  return { id: 'upload', name: 'Uploaded series', short: 'Uploaded', price: 5, startMs: first * DAY, N, total, mu: null, obs: null, raw,
    promo: new Uint8Array(total), injected: null, synthetic: false, blurb: 'Your own daily demand series.' };
}

/* ============================================================
   2. CLEANING  (outlier detection + imputation)
   ============================================================ */
function cleanSeries(raw, opt, promo) {
  const N = raw.length, thr = opt.thr, out = new Float64Array(N), flags = new Uint8Array(N);
  const med = new Float64Array(N), scale = new Float64Array(N);
  for (let i = 0; i < N; i++) {
    const v = [];
    for (let k = -3; k <= 3; k++) {
      if (k === 0) continue;
      const j = i + 7 * k;
      if (j >= 0 && j < N && isFinite(raw[j]) && !(promo && promo[j])) v.push(raw[j]);
    }
    if (v.length < 3) { med[i] = NaN; scale[i] = NaN; continue; }
    const m = median(v), mad = median(v.map(x => Math.abs(x - m)));
    med[i] = m; scale[i] = Math.max(1.4826 * mad, 0.08 * m, 1);
  }
  const base = new Float64Array(N);
  let nOut = 0, nMiss = 0;
  for (let i = 0; i < N; i++) {
    base[i] = raw[i];
    if (!isFinite(raw[i])) { flags[i] = 1; nMiss++; continue; }
    if (!(promo && promo[i]) && isFinite(med[i]) && Math.abs(raw[i] - med[i]) / scale[i] > thr) {
      flags[i] = 2; nOut++;
      if (opt.outlier === 'median') base[i] = med[i];
      else if (opt.outlier === 'cap') base[i] = med[i] + Math.sign(raw[i] - med[i]) * thr * scale[i];
    }
  }
  for (let i = 0; i < N; i++) {
    if (flags[i] !== 1) { out[i] = Math.max(0, base[i]); continue; }
    let val;
    if (opt.missing === 'zero') val = 0;
    else if (opt.missing === 'wmedian' && isFinite(med[i])) val = med[i];
    else {
      let a = i - 1, b = i + 1;
      while (a >= 0 && !isFinite(base[a])) a--;
      while (b < N && !isFinite(base[b])) b++;
      if (a >= 0 && b < N) val = base[a] + (base[b] - base[a]) * (i - a) / (b - a);
      else if (a >= 0) val = base[a]; else if (b < N) val = base[b]; else val = 0;
    }
    out[i] = Math.max(0, val);
  }
  return { y: out, flags, med, nOut, nMiss };
}

/* ============================================================
   3. RIDGE REGRESSION  (normal equation and gradient descent)
   ============================================================ */
const DOW_NAMES = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

function rawFeatures(ctx, cfg) {
  const total = ctx.total, names = [], cols = [];
  if (cfg.trend) { names.push('trend'); cols.push(Float64Array.from({ length: total }, (_, i) => i)); }
  if (cfg.weekday) for (let d = 1; d <= 6; d++) {
    names.push(DOW_NAMES[d]);
    cols.push(Float64Array.from({ length: total }, (_, i) => dow(ctx.startMs, i) === d ? 1 : 0));
  }
  for (let k = 1; k <= cfg.K; k++) {
    names.push('sin' + k, 'cos' + k);
    cols.push(Float64Array.from({ length: total }, (_, i) => Math.sin(2 * Math.PI * k * i / 365.25)));
    cols.push(Float64Array.from({ length: total }, (_, i) => Math.cos(2 * Math.PI * k * i / 365.25)));
  }
  if (cfg.promo && ctx.hasPromo) { names.push('promo'); cols.push(Float64Array.from(ctx.promo)); }
  return { names, cols };
}

function standardize(cols, a, b) {
  const st = cols.map(c => {
    let m = 0; for (let i = a; i < b; i++) m += c[i]; m /= (b - a);
    let v = 0; for (let i = a; i < b; i++) v += (c[i] - m) * (c[i] - m);
    return { mean: m, sd: Math.sqrt(v / (b - a)) || 1 };
  });
  const Z = cols.map((c, j) => Float64Array.from(c, x => (x - st[j].mean) / st[j].sd));
  return { Z, st };
}

function buildX(Z, a, b) {
  const n = b - a, p = Z.length + 1, X = new Float64Array(n * p);
  for (let r = 0; r < n; r++) {
    X[r * p] = 1;
    for (let j = 0; j < Z.length; j++) X[r * p + j + 1] = Z[j][a + r];
  }
  return { X, n, p };
}

function solveSPD(A, b, p) {            // Cholesky  A = L L^T,  solve A x = b
  const L = new Float64Array(p * p);
  for (let i = 0; i < p; i++) for (let j = 0; j <= i; j++) {
    let s = A[i * p + j];
    for (let k = 0; k < j; k++) s -= L[i * p + k] * L[j * p + k];
    if (i === j) L[i * p + i] = Math.sqrt(Math.max(s, 1e-12));
    else L[i * p + j] = s / L[j * p + j];
  }
  const z = new Float64Array(p), x = new Float64Array(p);
  for (let i = 0; i < p; i++) { let s = b[i]; for (let k = 0; k < i; k++) s -= L[i * p + k] * z[k]; z[i] = s / L[i * p + i]; }
  for (let i = p - 1; i >= 0; i--) { let s = z[i]; for (let k = i + 1; k < p; k++) s -= L[k * p + i] * x[k]; x[i] = s / L[i * p + i]; }
  return x;
}

function gramMatrix(X, n, p, lambda) {                 // A = X^T X / n + lambda * diag(0,1,...,1)
  const A = new Float64Array(p * p);
  for (let r = 0; r < n; r++) {
    const o = r * p;
    for (let i = 0; i < p; i++) { const xi = X[o + i]; if (xi === 0) continue; for (let j = 0; j <= i; j++) A[i * p + j] += xi * X[o + j]; }
  }
  for (let i = 0; i < p; i++) for (let j = 0; j <= i; j++) { A[i * p + j] /= n; A[j * p + i] = A[i * p + j]; }
  for (let i = 1; i < p; i++) A[i * p + i] += lambda;
  return A;
}

function ridgeNormalEq(X, y, n, p, lambda) {           // (X^T X / n + lambda I0) w = X^T y / n
  const A = gramMatrix(X, n, p, lambda), rhs = new Float64Array(p);
  for (let r = 0; r < n; r++) for (let j = 0; j < p; j++) rhs[j] += X[r * p + j] * y[r];
  for (let j = 0; j < p; j++) rhs[j] /= n;
  return solveSPD(A, rhs, p);
}

function ridgeLoss(X, y, n, p, w, lambda) {            // J(w) = 1/(2n) ||Xw - y||^2 + (lambda/2) ||w_1:||^2
  let s = 0;
  for (let r = 0; r < n; r++) { let f = 0; for (let j = 0; j < p; j++) f += X[r * p + j] * w[j]; s += (f - y[r]) * (f - y[r]); }
  let pen = 0; for (let j = 1; j < p; j++) pen += w[j] * w[j];
  return s / (2 * n) + 0.5 * lambda * pen;
}

/* Batch gradient descent. Returns every iterate so the UI can animate it. */
function ridgeGD(X, y, n, p, lambda, lr, iters) {
  const W = new Float64Array((iters + 1) * p);          // W[k] = weights after k steps (W[0] = zeros)
  const loss = new Float64Array(iters + 1);
  const w = new Float64Array(p), r = new Float64Array(n), g = new Float64Array(p);
  loss[0] = ridgeLoss(X, y, n, p, w, lambda);
  let diverged = false;
  for (let k = 1; k <= iters; k++) {
    for (let i = 0; i < n; i++) { let f = 0; for (let j = 0; j < p; j++) f += X[i * p + j] * w[j]; r[i] = f - y[i]; }
    g.fill(0);
    for (let i = 0; i < n; i++) for (let j = 0; j < p; j++) g[j] += X[i * p + j] * r[i];
    for (let j = 0; j < p; j++) { g[j] = g[j] / n + (j > 0 ? lambda * w[j] : 0); w[j] -= lr * g[j]; }
    W.set(w, k * p);
    loss[k] = ridgeLoss(X, y, n, p, w, lambda);
    if (!isFinite(loss[k]) || loss[k] > 1e15) { diverged = true; for (let q = k + 1; q <= iters; q++) { loss[q] = NaN; } loss[k] = NaN; break; }
  }
  return { W, loss, diverged };
}

function lambdaMax(A, p) {                              // power iteration -> largest eigenvalue of A
  let v = new Float64Array(p).fill(1 / Math.sqrt(p)), lam = 0;
  for (let it = 0; it < 60; it++) {
    const u = new Float64Array(p);
    for (let i = 0; i < p; i++) { let s = 0; for (let j = 0; j < p; j++) s += A[i * p + j] * v[j]; u[i] = s; }
    let nrm = 0; for (let i = 0; i < p; i++) nrm += u[i] * u[i]; nrm = Math.sqrt(nrm);
    lam = nrm; for (let i = 0; i < p; i++) v[i] = u[i] / nrm;
  }
  return lam;
}

/* Fit ridge on observations [a, b) and predict every row of the calendar (train, test and the future). */
function fitRegression(ctx, trainEnd, cfg) {
  const a = cfg.window > 0 ? Math.max(0, trainEnd - cfg.window) : 0, b = trainEnd;
  const rf = rawFeatures(ctx, cfg);
  const { Z, st } = standardize(rf.cols, a, b);
  const { X, n, p } = buildX(Z, a, b);
  const yv = ctx.y.subarray(a, b);
  const w = ridgeNormalEq(X, yv, n, p, cfg.lambda);
  const pred = new Float64Array(ctx.total);
  for (let i = 0; i < ctx.total; i++) { let f = w[0]; for (let j = 0; j < Z.length; j++) f += w[j + 1] * Z[j][i]; pred[i] = f; }
  const cum = new Float64Array(ctx.total + 1);
  for (let i = 0; i < ctx.total; i++) cum[i + 1] = cum[i] + Math.max(0, pred[i]);
  return { w, names: ['intercept'].concat(rf.names), Z, st, X, n, p, a, b, yv, pred, cum, lambda: cfg.lambda };
}
const predictRow = (fit, w, i) => { let f = w[0]; for (let j = 0; j < fit.Z.length; j++) f += w[j + 1] * fit.Z[j][i]; return f; };

/* ============================================================
   4. HOLT-WINTERS  (additive, damped trend, weekly season)
   ============================================================ */
function hwInit(y) {
  let m1 = 0, m2 = 0;
  for (let i = 0; i < M; i++) { m1 += y[i]; m2 += y[M + i]; }
  m1 /= M; m2 /= M;
  const s = new Float64Array(M);
  for (let i = 0; i < M; i++) s[i] = ((y[i] - m1) + (y[M + i] - m2)) / 2;
  return { l: m1, b: (m2 - m1) / M, s };
}
function hwStep(st, yt, t, al, be, ga, phi) {
  const k = t % M, base = st.l + phi * st.b;
  const lNew = al * (yt - st.s[k]) + (1 - al) * base;
  const bNew = be * (lNew - st.l) + (1 - be) * phi * st.b;
  st.s[k] = ga * (yt - base) + (1 - ga) * st.s[k];
  st.l = lNew; st.b = bNew;
}
function hwRun(y, n, al, be, ga, phi) {
  const st = hwInit(y), fit = new Float64Array(n);
  let sse = 0, cnt = 0;
  for (let t = 0; t < n; t++) {
    const f = st.l + phi * st.b + st.s[t % M];
    fit[t] = f;
    if (t >= M) { const e = y[t] - f; sse += e * e; cnt++; }
    hwStep(st, y[t], t, al, be, ga, phi);
  }
  return { st, fit, sse, cnt };
}
function hwForecast(st, n, H, phi) {
  const out = new Float64Array(H); let cum = 0, pw = 1;
  for (let h = 1; h <= H; h++) { pw *= phi; cum += pw; out[h - 1] = st.l + cum * st.b + st.s[(n - 1 + h) % M]; }
  return out;
}
function hwFit(y, n, phi) {
  const ev = (a, b, g) => hwRun(y, n, a, b, g, phi).sse;
  let best = { a: 0.2, b: 0.01, g: 0.1, sse: Infinity };
  for (const a of [0.02, 0.05, 0.1, 0.2, 0.3, 0.5, 0.7])
    for (const b of [0, 0.005, 0.01, 0.03, 0.1])
      for (const g of [0, 0.02, 0.05, 0.1, 0.2, 0.4]) {
        const s = ev(a, b, g); if (s < best.sse) best = { a, b, g, sse: s };
      }
  const lim = { a: [0.001, 0.999], b: [0, 0.5], g: [0, 0.999] };
  for (const step of [0.05, 0.02, 0.01, 0.005]) {
    let improved = true, guard = 0;
    while (improved && guard++ < 30) {
      improved = false;
      for (const key of ['a', 'b', 'g']) for (const dir of [-1, 1]) {
        const c = Object.assign({}, best);
        c[key] = Math.min(lim[key][1], Math.max(lim[key][0], c[key] + dir * step * (key === 'b' ? 0.2 : 1)));
        c.sse = ev(c.a, c.b, c.g);
        if (c.sse < best.sse - 1e-9) { best = c; improved = true; }
      }
    }
  }
  return { alpha: best.a, beta: best.b, gamma: best.g, sse: best.sse };
}

/* ============================================================
   5. FORECASTERS  (static multi-step and online one-day-at-a-time)
   ============================================================ */
const MODELS = [
  { key: 'naive',  name: 'Naive (last value)' },
  { key: 'snaive', name: 'Seasonal naive (7 days)' },
  { key: 'ma7',    name: 'Moving average (7 days)' },
  { key: 'hw',     name: 'Holt-Winters' },
  { key: 'reg',    name: 'Ridge regression' },
  { key: 'blend',  name: 'Blend (HW + regression)' }
];

/* prepareOrigin: fit every model using only the first o observations. */
function prepareOrigin(ctx, o, opt) {
  opt = opt || {};
  const reg = fitRegression(ctx, o, ctx.regCfg);
  let params;
  if (opt.optimizeHW) { const f = hwFit(ctx.y, o, ctx.hw.phi); params = { alpha: f.alpha, beta: f.beta, gamma: f.gamma, phi: ctx.hw.phi }; }
  else params = { alpha: ctx.hw.alpha, beta: ctx.hw.beta, gamma: ctx.hw.gamma, phi: ctx.hw.phi };
  const run = hwRun(ctx.y, o, params.alpha, params.beta, params.gamma, params.phi);
  return { o, reg, hw: { params, st: run.st, fit: run.fit, sse: run.sse, cnt: run.cnt } };
}

/* An online forecaster that has seen `o` days; call advance() after each new observation in `path`. */
function makeOnline(key, ctx, prep, o, path) {
  let n = o;
  const hasHW = key === 'hw' || key === 'blend';
  const st = hasHW ? { l: prep.hw.st.l, b: prep.hw.st.b, s: Float64Array.from(prep.hw.st.s) } : null;
  const P = prep.hw.params;
  const reg = prep.reg;
  function pathFC(H) {
    const out = new Float64Array(H);
    if (key === 'naive') out.fill(path[n - 1]);
    else if (key === 'snaive') for (let h = 0; h < H; h++) out[h] = path[n - 7 + (h % 7)];
    else if (key === 'ma7') { let s = 0; for (let i = 1; i <= 7; i++) s += path[n - i]; out.fill(s / 7); }
    else {
      const hw = hasHW ? hwForecast(st, n, H, P.phi) : null;
      for (let h = 0; h < H; h++) {
        const r = reg ? Math.max(0, reg.pred[n + h]) : 0, w = hw ? Math.max(0, hw[h]) : 0;
        out[h] = key === 'reg' ? r : key === 'hw' ? w : 0.5 * (r + w);
      }
    }
    return out;
  }
  return {
    get n() { return n; },
    advance() { if (hasHW) hwStep(st, path[n], n, P.alpha, P.beta, P.gamma, P.phi); n++; },
    path: pathFC,
    lead(L) { let s = 0; const f = pathFC(L); for (let i = 0; i < L; i++) s += f[i]; return s; }
  };
}
const forecastStatic = (key, ctx, prep, o, H) => makeOnline(key, ctx, prep, o, ctx.y).path(H);

/* ============================================================
   6. METRICS AND VALIDATION
   ============================================================ */
function metrics(actual, pred, scale) {
  const n = actual.length; let ae = 0, se = 0, bias = 0, sm = 0, smN = 0;
  for (let i = 0; i < n; i++) {
    const e = pred[i] - actual[i];
    ae += Math.abs(e); se += e * e; bias += e;
    const den = Math.abs(actual[i]) + Math.abs(pred[i]);
    if (den > 0) { sm += 2 * Math.abs(e) / den; smN++; }
  }
  return { mae: ae / n, rmse: Math.sqrt(se / n), bias: bias / n, smape: smN ? 100 * sm / smN : NaN, mase: scale ? (ae / n) / scale : NaN };
}
function maseScale(y, n) {                              // in-sample MAE of the 7-day seasonal naive forecast
  let s = 0, c = 0;
  for (let t = M; t < n; t++) { s += Math.abs(y[t] - y[t - M]); c++; }
  return s / c;
}

function evaluateHoldout(ctx, nTrain, prep) {
  const H = ctx.N - nTrain, out = {}, actual = ctx.y.subarray(nTrain, ctx.N);
  const scale = maseScale(ctx.y, nTrain);
  for (const m of MODELS) {
    const f = forecastStatic(m.key, ctx, prep, nTrain, H);
    out[m.key] = { fc: f, m: metrics(actual, f, scale) };
  }
  return { H, out, scale };
}

/* Rolling-origin cross-validation inside the training region. HW parameters and regression
   coefficients are refit at every origin. */
function rollingOrigin(ctx, nTrain, folds, Hcv, step) {
  const res = {}; for (const m of MODELS) res[m.key] = { folds: [], errs: [] };
  const origins = [];
  for (let k = 0; k < folds; k++) origins.push(nTrain - Hcv - (folds - 1 - k) * step);
  for (const o of origins) {
    const prep = prepareOrigin(ctx, o, { optimizeHW: true });
    const scale = maseScale(ctx.y, o), actual = ctx.y.subarray(o, o + Hcv);
    for (const m of MODELS) {
      const f = forecastStatic(m.key, ctx, prep, o, Hcv);
      res[m.key].folds.push(metrics(actual, f, scale));
      for (let i = 0; i < Hcv; i++) res[m.key].errs.push(actual[i] - f[i]);
    }
  }
  for (const m of MODELS) {
    const r = res[m.key], fs = r.folds;
    r.mean = {}; r.sd = {};
    for (const k of ['mae', 'rmse', 'smape', 'mase', 'bias']) { const v = fs.map(f => f[k]); r.mean[k] = mean(v); r.sd[k] = sd(v); }
    r.sigma = Math.sqrt(mean(r.errs.map(e => e * e)));
  }
  return { res, origins, Hcv };
}

/* ============================================================
   7. INVENTORY POLICY AND SIMULATION
   ============================================================ */
const eoq = (D, K, h) => Math.sqrt(2 * D * K / h);

/* (s, Q) policy, reviewed daily. An order placed at the end of day t arrives at the start of day t+L+1,
   so exactly L days of demand fall inside the lead time. Unmet demand is lost. */
function simulate(ctx, o) {
  const { path, t0, t1, L, Q, getROP, init, hday, K, pen } = o;
  const T = t1 - t0, onHand = new Float64Array(T), lostArr = new Float64Array(T), ropArr = new Float64Array(T);
  const pipe = new Float64Array(T + L + 3);
  let inv = init, onOrder = 0, lostTot = 0, demTot = 0, holdSum = 0, nOrders = 0, stockDays = 0;
  const orders = [];
  for (let t = t0; t < t1; t++) {
    const i = t - t0;
    inv += pipe[i]; onOrder -= pipe[i];
    const d = path[t], sold = Math.min(inv, d), lost = d - sold;
    inv -= sold; lostArr[i] = lost; lostTot += lost; demTot += d; if (lost > 0) stockDays++;
    onHand[i] = inv; holdSum += inv;
    const rop = getROP(t);
    ropArr[i] = rop;
    const ip = inv + onOrder;
    if (ip <= rop) {
      const q = Math.max(1, Math.ceil((rop - ip) / Q)) * Q;
      onOrder += q; nOrders++;
      const arr = i + L + 1; if (arr < pipe.length) pipe[arr] += q;
      orders.push({ i, q, arrive: arr });
    }
  }
  let cycOK = 0, cycN = 0;
  for (const od of orders) {
    if (od.i + L >= T) continue;
    cycN++;
    let ok = true;
    for (let j = od.i + 1; j <= od.i + L; j++) if (lostArr[j] > 0) { ok = false; break; }
    if (ok) cycOK++;
  }
  const holdCost = holdSum * hday, orderCost = nOrders * K, stockCost = lostTot * pen;
  return {
    onHand, lostArr, ropArr, orders, endInv: inv, onOrder,
    kpi: {
      fill: demTot > 0 ? 1 - lostTot / demTot : 1, lost: lostTot, demand: demTot,
      avail: 1 - stockDays / T, csl: cycN ? cycOK / cycN : NaN, cycles: cycN,
      avgInv: holdSum / T, nOrders, holdCost, orderCost, stockCost, total: holdCost + orderCost + stockCost
    }
  };
}

/* Build the three policies used throughout the site and run them on a demand path. */
function runPolicies(ctx, prepTrain, nTrain, cfg, path, which) {
  const L = cfg.L, z = normInv(cfg.service);
  const yHist = ctx.y.subarray(Math.max(0, nTrain - 365), nTrain);
  const muHist = mean(yHist), sigHist = sd(yHist);
  const D = muHist * 365, hyr = cfg.holdRate * cfg.price, Q = Math.max(1, Math.round(eoq(D, cfg.K, hyr)));
  const init = Math.round(Q / 2 + muHist * L);
  const base = { path, t0: nTrain, t1: ctx.N, L, Q, init, hday: hyr / 365, K: cfg.K, pen: cfg.pen };
  const out = {};
  const want = which || ['fc', 'static0', 'staticSS'];
  if (want.includes('fc')) {
    const onl = makeOnline(cfg.model, ctx, prepTrain, nTrain, path);
    const ss = z * cfg.sigma * Math.sqrt(L);
    out.fc = simulate(ctx, Object.assign({}, base, { getROP: t => { onl.advance(); return onl.lead(L) + ss; } }));
    out.fc.ss = ss;
  }
  if (want.includes('static0')) out.static0 = simulate(ctx, Object.assign({}, base, { getROP: () => muHist * L }));
  if (want.includes('staticSS')) {
    const ss = z * sigHist * Math.sqrt(L);
    out.staticSS = simulate(ctx, Object.assign({}, base, { getROP: () => muHist * L + ss }));
    out.staticSS.ss = ss;
  }
  out.info = { z, Q, muHist, sigHist, D, hyr, init };
  return out;
}

/* Monte Carlo: alternative futures = reference mean x (1 + resampled relative noise). */
function monteCarlo(ctx, prepTrain, nTrain, cfg, refMu, reps, seed) {
  const rng = mulberry32(seed || 7);
  const pool = [];
  for (let i = 0; i < nTrain; i++) if (isFinite(ctx.y[i])) pool.push((ctx.y[i] - refMu[i]) / Math.max(refMu[i], 1));
  const res = { fc: [], static0: [], staticSS: [] };
  for (let r = 0; r < reps; r++) {
    const path = Float64Array.from(ctx.y);
    for (let t = nTrain; t < ctx.N; t++) path[t] = Math.max(0, Math.round(refMu[t] * (1 + pool[Math.floor(rng() * pool.length)]) * (cfg.shock || 1)));
    const pol = runPolicies(ctx, prepTrain, nTrain, cfg, path);
    for (const k of Object.keys(res)) res[k].push(pol[k].kpi);
  }
  return res;
}

const api = {
  DAY, M, EXT, mulberry32, randn, sum, mean, sd, median, quantile, skewness, normCdf, normPdf, normInv,
  dow, doy, isoDate, PRODUCTS, generate, parseCsv, cleanSeries,
  rawFeatures, standardize, buildX, solveSPD, ridgeNormalEq, ridgeLoss, ridgeGD, gramMatrix, lambdaMax, fitRegression, predictRow,
  hwInit, hwRun, hwForecast, hwFit, MODELS, prepareOrigin, makeOnline, forecastStatic,
  metrics, maseScale, evaluateHoldout, rollingOrigin, eoq, simulate, runPolicies, monteCarlo
};
if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.Core = api;
})(typeof window !== 'undefined' ? window : globalThis);
