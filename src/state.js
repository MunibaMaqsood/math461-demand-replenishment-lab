/* ============================================================
   state.js - shared settings, cached computations and helpers
   ============================================================ */
const C = Core;
const MODEL_COL = { reg: 'var(--s1)', hw: 'var(--s2)', blend: 'var(--s3)', ma7: 'var(--s4)', snaive: 'var(--s5)', naive: 'var(--s6)' };
const MODEL_NAME = Object.fromEntries(C.MODELS.map(m => [m.key, m.name]));
const POLICY_NAME = { fc: 'Forecast-driven', staticSS: 'Static + safety stock', static0: 'Static, no safety stock' };
const POLICY_COL = { fc: 'var(--s1)', staticSS: 'var(--s4)', static0: 'var(--s2)' };

const S = {
  product: 'water', H: 90,
  clean: { thr: 4, outlier: 'median', missing: 'wmedian' },
  reg: { trend: true, weekday: true, promo: true, K: 3, lambda: 0.01, window: 0, lrLog: -0.5, iters: 1500 },
  hw: { alpha: 0.2, beta: 0.01, gamma: 0.1, phi: 0.98 },
  rep: { model: 'blend', L: 7, service: 0.95, holdRate: 0.25, K: 25, penFrac: 0.5 },
  ev: { model: 'reg' },
  wi: null
};
let UPLOAD = null;
const memo = {};
function cached(name, key, fn) {
  const k = JSON.stringify(key);
  if (memo[name] && memo[name].k === k) return memo[name].v;
  const v = fn(); memo[name] = { k, v }; return v;
}

function getData() {
  return cached('data', [S.product, UPLOAD && UPLOAD.stamp], () => (S.product === 'upload' && UPLOAD) ? UPLOAD : C.generate(S.product, 730, 42));
}
function getCtx() {
  const d = getData();
  const ctx = cached('ctx', [d.id, d.stamp || 0, S.clean], () => {
    const cl = C.cleanSeries(d.raw, S.clean, d.synthetic ? d.promo : null);
    return { d, cl, y: cl.y, N: d.N, total: d.total, startMs: d.startMs, promo: d.promo, hasPromo: !!d.synthetic };
  });
  ctx.regCfg = { trend: S.reg.trend, weekday: S.reg.weekday, K: S.reg.K, promo: S.reg.promo && ctx.hasPromo, lambda: S.reg.lambda, window: S.reg.window };
  ctx.hw = Object.assign({}, S.hw);
  ctx.nTrain = ctx.N - S.H;
  return ctx;
}
const baseKey = ctx => [ctx.d.id, ctx.d.stamp || 0, S.clean, S.H];
function getPrep() {
  const ctx = getCtx();
  return cached('prep', [baseKey(ctx), ctx.regCfg, ctx.hw], () => C.prepareOrigin(ctx, ctx.nTrain));
}
function getEval() {
  const ctx = getCtx();
  return cached('eval', [baseKey(ctx), ctx.regCfg, ctx.hw], () => C.evaluateHoldout(ctx, ctx.nTrain, getPrep()));
}
function getCV() {
  const ctx = getCtx();
  return cached('cv', [baseKey(ctx), ctx.regCfg, ctx.hw.phi], () => C.rollingOrigin(ctx, ctx.nTrain, 6, 14, 14));
}
function repCfg(over) {
  const ctx = getCtx(), r = Object.assign({}, S.rep, over || {}), cv = getCV();
  const price = ctx.d.price;
  return { model: r.model, L: r.L, service: r.service, price, holdRate: r.holdRate, K: r.K, pen: price * r.penFrac,
    sigma: cv.res[r.model].sigma * (r.sigmaMult || 1), shock: r.shock || 1 };
}
function shockedPath(ctx, shock) {
  const p = Float64Array.from(ctx.y);
  if (shock && shock !== 1) for (let t = ctx.nTrain; t < ctx.N; t++) p[t] = p[t] * shock;
  return p;
}
function getRep() {
  const ctx = getCtx(), cfg = repCfg();
  return cached('rep', [baseKey(ctx), ctx.regCfg, ctx.hw, S.rep], () => C.runPolicies(ctx, getPrep(), ctx.nTrain, cfg, ctx.y));
}
function refMean(ctx) {
  if (ctx.d.mu) return ctx.d.mu;
  const all = cached('prepRef', [baseKey(ctx), ctx.regCfg], () => C.prepareOrigin(ctx, ctx.N));
  return Float64Array.from(all.reg.pred, v => Math.max(0, v));
}
function getToday() {
  const ctx = getCtx(), rep = getRep();
  return cached('today', [baseKey(ctx), ctx.regCfg, ctx.hw, S.rep], () => {
    const all = cached('prepAll', [baseKey(ctx), ctx.regCfg, ctx.hw], () => C.prepareOrigin(ctx, ctx.N));
    const onl = C.makeOnline(S.rep.model, ctx, all, ctx.N, ctx.y);
    const fp = onl.path(100), L = S.rep.L, ss = rep.fc.ss, Q = rep.info.Q;
    const ip = rep.fc.endInv + rep.fc.onOrder;
    let day = -1, cum = 0;
    for (let j = 0; j < 60; j++) {
      let lead = 0; for (let i = j; i < j + L; i++) lead += fp[i];
      if (ip - cum <= lead + ss) { day = j; break; }
      cum += fp[j];
    }
    let lead0 = 0; for (let i = 0; i < L; i++) lead0 += fp[i];
    const nextQ = Math.max(1, Math.ceil((lead0 + ss - ip) / Q)) * Q;
    return { fp, ip, onHand: rep.fc.endInv, onOrder: rep.fc.onOrder, rop0: lead0 + ss, day, Q, qty: day === 0 ? nextQ : Q };
  });
}

/* ---------- helpers shared by the tabs ---------- */
const dateStr = (ctx, i) => C.isoDate(ctx.startMs + i * C.DAY);
const idxs = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, k) => a + k);
const arr = (f, n, off) => Array.from({ length: n }, (_, i) => f(i + (off || 0)));
const pct = (v, d) => (v * 100).toFixed(d === undefined ? 1 : d) + '%';
const money = v => (v < 0 ? '-' : '') + '$' + Math.abs(v).toLocaleString('en-US', { maximumFractionDigits: Math.abs(v) < 100 ? 2 : 0 });

function slider(id, label, min, max, step, val) {
  return `<label class="ctl"><span class="ctl-l">${label}</span><output id="${id}-o"></output><input type="range" id="${id}" min="${min}" max="${max}" step="${step}" value="${val}"></label>`;
}
/* bind(id, getter(value) -> display text, setter(number)) */
function bindRange(id, show, set) {
  const el = $('#' + id), out = $('#' + id + '-o');
  const upd = () => { out.textContent = show(Number(el.value)); };
  el.addEventListener('input', () => { upd(); set(Number(el.value)); });
  upd();
  return { sync(v) { el.value = v; upd(); } };
}
function bindCheck(id, set) { $('#' + id).addEventListener('change', e => set(e.target.checked)); }
function bindSelect(id, set) { $('#' + id).addEventListener('change', e => set(e.target.value)); }

const TABS = {};                                 // name -> { build(), update(), built, dirty }
let activeTab = 'overview';
let _raf = 0;
function invalidate() {
  Object.values(TABS).forEach(t => t.dirty = true);
  cancelAnimationFrame(_raf);
  _raf = requestAnimationFrame(() => refreshActive());
}
function refreshActive() {
  const t = TABS[activeTab]; if (!t) return;
  if (!t.built) { t.build(); t.built = true; }
  if (t.dirty !== false) { t.dirty = false; t.update(); }
}
const modelOptions = (sel, keys) => (keys || C.MODELS.map(m => m.key)).map(k => `<option value="${k}" ${k === sel ? 'selected' : ''}>${MODEL_NAME[k]}</option>`).join('');
const swatch = k => `<span class="sw" style="background:${MODEL_COL[k]}"></span>`;
