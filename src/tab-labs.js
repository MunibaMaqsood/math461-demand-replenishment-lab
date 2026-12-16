/* ============================================================
   Regression lab (ridge, gradient descent animation) and Smoothing lab (Holt-Winters)
   ============================================================ */
const GDS = { s: 1000, playing: false, raf: 0, data: null };
const itOf = (s, iters) => Math.round(iters * Math.pow(s / 1000, 2));
const escHtml = t => t.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

function getGD() {
  const ctx = getCtx(), prep = getPrep(), fit = prep.reg;
  return cached('gd', [baseKey(ctx), ctx.regCfg, S.reg.lrLog, S.reg.iters], () => {
    const lr = Math.pow(10, S.reg.lrLog), iters = S.reg.iters, p = fit.p;
    const gd = C.ridgeGD(fit.X, fit.yv, fit.n, p, fit.lambda, lr, iters);
    const hl = new Float64Array(iters + 1), H = ctx.N - ctx.nTrain;
    for (let k = 0; k <= iters; k++) {
      if (!isFinite(gd.loss[k])) { hl[k] = NaN; continue; }
      let s = 0;
      for (let i = ctx.nTrain; i < ctx.N; i++) {
        let f = gd.W[k * p]; for (let j = 0; j < p - 1; j++) f += gd.W[k * p + j + 1] * fit.Z[j][i];
        s += (f - ctx.y[i]) * (f - ctx.y[i]);
      }
      hl[k] = s / (2 * H);
    }
    const A = C.gramMatrix(fit.X, fit.n, p, fit.lambda);
    const samp = []; for (let j = 0; j < 400; j++) samp.push(Math.round(Math.pow(j / 399, 2) * iters));
    return { gd, hl, lr, iters, lmax: C.lambdaMax(A, p), Jstar: C.ridgeLoss(fit.X, fit.yv, fit.n, p, fit.w, fit.lambda), samp: Array.from(new Set(samp)) };
  });
}
function gdPredict(fit, w, N) {
  const out = new Float64Array(N);
  for (let i = 0; i < N; i++) { let f = w[0]; for (let j = 0; j < fit.Z.length; j++) f += w[j + 1] * fit.Z[j][i]; out[i] = f; }
  return out;
}
function getComplexity() {
  const ctx = getCtx();
  return cached('cplx', [baseKey(ctx), Object.assign({}, ctx.regCfg, { K: 0 })], () => {
    const out = [];
    for (let K = 0; K <= 12; K++) {
      const cfg = Object.assign({}, ctx.regCfg, { K }), f = C.fitRegression(ctx, ctx.nTrain, cfg);
      const rm = (a, b) => { let s = 0; for (let i = a; i < b; i++) { const e = Math.max(0, f.pred[i]) - ctx.y[i]; s += e * e; } return Math.sqrt(s / (b - a)); };
      out.push({ K, train: rm(f.a, ctx.nTrain), test: rm(ctx.nTrain, ctx.N) });
    }
    return out;
  });
}

TABS.regression = {
  build() {
    const ctx = getCtx();
    $('#tab-regression').innerHTML = `
      <div class="head"><span class="lab">Step 2 · Machine learning implementation</span><h2>Regression lab: ridge regression by gradient descent</h2>
        <p>Demand is modelled as a linear function of calendar features: a trend, weekday effects, yearly sine and cosine waves and promotions. Weights start at zero and gradient descent walks them downhill on the loss. The closed-form normal equation gives the exact answer to compare against.</p></div>
      <div class="split">
        <div class="stack">
          <div class="card"><h3>Features</h3>
            <label class="chk"><input type="checkbox" id="r-trend"> Linear trend</label>
            <label class="chk"><input type="checkbox" id="r-wd"> Weekday effects</label>
            <label class="chk"><input type="checkbox" id="r-promo"> Promotion flag</label>
            ${slider('r-K', 'Yearly Fourier order K', 0, 12, 1, S.reg.K)}
            ${slider('r-lam', 'Ridge penalty λ (log10)', -4, 1, 0.25, Math.log10(S.reg.lambda))}
            ${slider('r-win', 'Training window (days)', 60, ctx.nTrain, 10, S.reg.window || ctx.nTrain)}
            <p class="note">Raise K and shorten the window to overfit: training error keeps falling while held-out error climbs.</p>
          </div>
          <div class="card"><h3>Optimizer</h3>
            ${slider('r-lr', 'Learning rate η (log10)', -3, 0.4, 0.05, S.reg.lrLog)}
            ${slider('r-it', 'Iterations', 50, 4000, 50, S.reg.iters)}
            <p class="note" id="r-lim"></p>
            <div class="btns"><button class="btn" id="r-play">Play from zero</button><button class="btn ghost" id="r-opt">Set η = 1/λmax</button></div>
          </div>
        </div>
        <div class="stack">
          <div class="card"><h3>Gradient descent at iteration <span id="r-itn" class="mono"></span></h3>
            <label class="ctl" style="margin:6px 0 10px"><span class="ctl-l">Scrub through the run</span><output id="r-s-o"></output><input type="range" id="r-s" min="0" max="1000" step="1" value="1000"></label>
            <div class="kpis" id="r-kpis"></div>
          </div>
          <div class="card"><h3>Fit to the demand history</h3><p class="sub">Grey is the cleaned data. The shaded region is held out and never used for fitting.</p><div id="ch-fit"></div></div>
          <div class="grid">
            <div class="card"><h3>Loss curve</h3><p class="sub">Loss on a log scale against iterations (square-root axis). It settles at the closed-form minimum J*.</p><div id="ch-loss"></div></div>
            <div class="card"><h3>Bias and variance</h3><p class="sub">Error against model flexibility K, with the other settings as chosen.</p><div id="ch-cplx"></div></div>
          </div>
          <div class="card"><h3>Weights</h3><p class="sub">Standardized features. The gradient-descent column converges to the normal-equation column.</p><div class="tw"><table class="t" id="r-wtab"></table></div></div>
          <div class="card"><h3>The implementation</h3><p class="sub">This is the code running on this page, printed from the live function.</p>
            <details><summary>ridgeGD: batch gradient descent</summary><pre class="code" id="code-gd"></pre></details>
            <details><summary>ridgeNormalEq: closed-form solution</summary><pre class="code" id="code-ne"></pre></details>
          </div>
        </div>
      </div>`;
    $('#code-gd').textContent = C.ridgeGD.toString();
    $('#code-ne').textContent = C.ridgeNormalEq.toString() + '\n\n' + C.solveSPD.toString();
    $('#r-trend').checked = S.reg.trend; $('#r-wd').checked = S.reg.weekday; $('#r-promo').checked = S.reg.promo;
    const ch = (k, v) => { S.reg[k] = v; GDS.s = 1000; invalidate(); };
    bindCheck('r-trend', v => ch('trend', v)); bindCheck('r-wd', v => ch('weekday', v)); bindCheck('r-promo', v => ch('promo', v));
    bindRange('r-K', v => String(v), v => ch('K', v));
    bindRange('r-lam', v => (Math.pow(10, v) < 0.01 ? Math.pow(10, v).toExponential(0) : Math.pow(10, v).toFixed(2)), v => ch('lambda', Math.pow(10, v)));
    bindRange('r-win', v => v >= getCtx().nTrain - 5 ? 'all' : String(v), v => ch('window', v >= getCtx().nTrain - 5 ? 0 : v));
    bindRange('r-lr', v => Math.pow(10, v).toFixed(3), v => ch('lrLog', v));
    bindRange('r-it', v => String(v), v => ch('iters', v));
    const sc = bindRange('r-s', v => String(itOf(v, S.reg.iters)), v => { GDS.playing = false; GDS.s = v; renderGD(); $('#r-play').textContent = 'Play from zero'; });
    GDS.syncScrub = () => sc.sync(GDS.s);
    $('#r-opt').onclick = () => { const g = getGD(); const v = Math.round(Math.log10(1 / g.lmax) * 20) / 20; S.reg.lrLog = v; $('#r-lr').value = v; $('#r-lr-o').textContent = Math.pow(10, v).toFixed(3); GDS.s = 1000; invalidate(); };
    $('#r-play').onclick = () => {
      if (GDS.playing) { GDS.playing = false; $('#r-play').textContent = 'Play from zero'; return; }
      GDS.playing = true; GDS.s = 0; $('#r-play').textContent = 'Pause';
      const tick = () => {
        if (!GDS.playing) return;
        GDS.s = Math.min(1000, GDS.s + 4); GDS.syncScrub(); renderGD();
        if (GDS.s >= 1000) { GDS.playing = false; $('#r-play').textContent = 'Play from zero'; return; }
        GDS.raf = requestAnimationFrame(tick);
      };
      GDS.raf = requestAnimationFrame(tick);
    };
  },
  update() {
    const ctx = getCtx(), fit = getPrep().reg, g = getGD();
    GDS.data = { ctx, fit, g };
    $('#r-promo').disabled = !ctx.hasPromo;
    const win = $('#r-win'); win.max = ctx.nTrain; if (!S.reg.window) win.value = ctx.nTrain;
    $('#r-lim').textContent = `Largest curvature λmax = ${g.lmax.toFixed(2)}. Gradient descent is stable only for η < 2/λmax = ${(2 / g.lmax).toFixed(2)}. Your η is ${g.lr.toFixed(3)}${g.gd.diverged ? ' and the loss has blown up.' : g.lr > 2 / g.lmax ? ', above the limit.' : '.'}`;
    renderGD();
    const cp = getComplexity();
    chart($('#ch-cplx'), { h: 230, x: { min: 0, max: 12, ticks: [0, 2, 4, 6, 8, 10, 12] }, y: { title: 'RMSE, units per day', min: 0 }, label: 'Training and held-out error against K',
      layers: [
        { type: 'line', name: 'Training', xs: cp.map(r => r.K), ys: cp.map(r => r.train), color: 'var(--s1)', w: 2 },
        { type: 'pts', xs: cp.map(r => r.K), ys: cp.map(r => r.train), color: 'var(--s1)', r: 3 },
        { type: 'line', name: 'Held-out', xs: cp.map(r => r.K), ys: cp.map(r => r.test), color: 'var(--s2)', w: 2 },
        { type: 'pts', xs: cp.map(r => r.K), ys: cp.map(r => r.test), color: 'var(--s2)', r: 3 },
        { type: 'vline', x: S.reg.K, color: 'var(--muted)', label: 'your K' }
      ],
      tip: K => cp[K] ? `<b>K = ${K}</b>` + tipRows([['training', fmt(cp[K].train, 2)], ['held-out', fmt(cp[K].test, 2)]]) : '' });
  }
};

function renderGD() {
  const D = GDS.data; if (!D || !$('#ch-fit')) return;
  const { ctx, fit, g } = D, p = fit.p, it = itOf(GDS.s, g.iters), N = ctx.N;
  $('#r-itn').textContent = it + ' of ' + g.iters;
  const w = g.gd.W.subarray(it * p, (it + 1) * p);
  const pred = gdPredict(fit, w, N), ne = fit.pred;
  const rm = (a, b, P) => { let s = 0; for (let i = a; i < b; i++) { const e = Math.max(0, P[i]) - ctx.y[i]; s += e * e; } return Math.sqrt(s / (b - a)); };
  const trR = rm(fit.a, ctx.nTrain, pred), teR = rm(ctx.nTrain, N, pred), neTe = rm(ctx.nTrain, N, ne);
  let dw = 0; for (let j = 0; j < p; j++) dw = Math.max(dw, Math.abs(w[j] - fit.w[j]));
  const J = g.gd.loss[it];
  $('#r-kpis').innerHTML = `
    <div class="kpi"><span class="lab">Loss J(w)</span><b>${isFinite(J) ? fmt(J, 2) : 'diverged'}</b><small>minimum J* = ${fmt(g.Jstar, 2)}</small></div>
    <div class="kpi"><span class="lab">Training RMSE</span><b>${fmt(trR, 2)}</b><small>units per day</small></div>
    <div class="kpi"><span class="lab">Held-out RMSE</span><b>${fmt(teR, 2)}</b><small>normal equation: ${fmt(neTe, 2)}</small></div>
    <div class="kpi ${dw < 0.01 ? 'good' : ''}"><span class="lab">Max weight gap</span><b>${isFinite(dw) ? dw.toExponential(1) : '–'}</b><small>|w − w*| over all weights</small></div>`;
  const xs = idxs(0, N);
  chart($('#ch-fit'), { h: 280, x: { min: 0, max: N - 1, ticks: dateTicks(ctx.startMs, 0, N - 1, 8) }, y: { title: 'units per day', min: 0 }, label: 'Gradient descent fit against data',
    layers: [
      { type: 'vspan', x0: ctx.nTrain, x1: N - 1, label: 'held out' },
      { type: 'line', name: 'Cleaned demand', xs, ys: Array.from(ctx.y.subarray(0, N)), color: 'var(--muted)', w: 1, op: .7 },
      { type: 'line', name: 'Normal equation', xs, ys: Array.from(ne.subarray(0, N), v => Math.max(0, v)), color: 'var(--s2)', w: 1.6, dash: '5 4' },
      { type: 'line', name: 'Gradient descent now', xs, ys: Array.from(pred, v => Math.max(0, v)), color: 'var(--s1)', w: 2.2 }
    ],
    tip: i => (i >= 0 && i < N) ? `<b>${dateStr(ctx, i)}</b>` + tipRows([['actual', fmt(ctx.y[i], 1)], ['GD fit', fmt(Math.max(0, pred[i]), 1)], ['exact fit', fmt(Math.max(0, ne[i]), 1)]]) : '' });
  const lx = g.samp.map(k => Math.sqrt(k)), lg = v => isFinite(v) && v > 0 ? Math.log10(v) : NaN;
  const trL = g.samp.map(k => lg(g.gd.loss[k])), teL = g.samp.map(k => lg(g.hl[k]));
  const lo = Math.floor(Math.min(...[...trL, ...teL, lg(g.Jstar)].filter(isFinite))), hi = Math.ceil(Math.max(...[...trL, ...teL].filter(isFinite), 0));
  const ticks = []; for (let e = lo; e <= hi; e++) ticks.push(e);
  chart($('#ch-loss'), { h: 230, x: { min: 0, max: Math.sqrt(g.iters), ticks: [0, 10, 100, 500, 1000, 2000, 4000].filter(k => k <= g.iters).map(k => ({ v: Math.sqrt(k), label: String(k) })) },
    y: { min: lo, max: hi, ticks, fmt: v => fmtK(Math.pow(10, v)), title: 'loss, log scale' }, label: 'Loss against iteration',
    layers: [
      { type: 'hline', y: lg(g.Jstar), color: 'var(--muted)', label: 'J*' },
      { type: 'line', name: 'Training loss J', xs: lx, ys: trL, color: 'var(--s1)', w: 2 },
      { type: 'line', name: 'Held-out ½·MSE', xs: lx, ys: teL, color: 'var(--s2)', w: 2 },
      { type: 'vline', x: Math.sqrt(it), color: 'var(--ink)', dash: '2 3' }
    ],
    tip: v => { const k = Math.round(v * v); return k >= 0 && k <= g.iters ? `<b>iteration ${k}</b>` + tipRows([['J', fmt(g.gd.loss[k], 2)], ['held-out', fmt(g.hl[k], 2)]]) : ''; }, snap: false });
  $('#r-wtab').innerHTML = `<thead><tr><th>Feature</th><th class="n">GD (now)</th><th class="n">Normal eq.</th><th class="n">Difference</th></tr></thead><tbody>` +
    fit.names.map((nm, j) => `<tr><td>${nm}</td><td class="n">${fmt(w[j], 3)}</td><td class="n">${fmt(fit.w[j], 3)}</td><td class="n">${fmt(w[j] - fit.w[j], 4)}</td></tr>`).join('') + '</tbody>';
}

/* ---------------- Smoothing lab ---------------- */
TABS.smoothing = {
  build() {
    $('#tab-smoothing').innerHTML = `
      <div class="head"><span class="lab">Step 3 · Machine learning implementation</span><h2>Smoothing lab: Holt-Winters</h2>
        <p>Holt-Winters keeps three running estimates: the level of demand, its trend and a repeating weekly pattern. Each new day nudges them by a fraction set by α, β and γ. High values chase recent days. Low values stay calm.</p></div>
      <div class="split">
        <div class="stack">
          <div class="card"><h3>Smoothing weights</h3>
            ${slider('h-a', 'α level', 0.01, 0.99, 0.01, S.hw.alpha)}
            ${slider('h-b', 'β trend', 0, 0.3, 0.005, S.hw.beta)}
            ${slider('h-g', 'γ weekly pattern', 0, 0.99, 0.01, S.hw.gamma)}
            ${slider('h-p', 'φ trend damping', 0.8, 1, 0.01, S.hw.phi)}
            <div class="btns"><button class="btn" id="h-opt">Optimize on training data</button><button class="btn ghost" id="h-rst">Reset</button></div>
            <p class="note" id="h-note" style="margin-top:10px"></p>
          </div>
          <div class="card"><h3>Update rules</h3><div class="eq" id="h-eq"></div></div>
        </div>
        <div class="stack">
          <div class="card"><div class="kpis" id="h-kpis"></div></div>
          <div class="card"><h3>One-step fit and the held-out forecast</h3><p class="sub">Before the shaded line, each point is a forecast made one day ahead. After it, the model forecasts the whole held-out stretch from the last training day. The band is the 95% interval from cross-validated error.</p><div id="ch-hw"></div></div>
          <div class="grid">
            <div class="card"><h3>Learned weekly pattern</h3><p class="sub">Seasonal offsets at the end of training, units per day</p><div id="ch-seas"></div></div>
            <div class="card"><h3>Error landscape</h3>
              <label class="fld" style="margin:2px 0 0">Vary<select id="h-sw"><option value="alpha">α</option><option value="beta">β</option><option value="gamma">γ</option></select></label>
              <p class="sub">Training one-step RMSE with the other weights held at your settings.</p><div id="ch-sse"></div></div>
          </div>
        </div>
      </div>`;
    const ch = (k, v) => { S.hw[k] = v; invalidate(); };
    this.sl = {
      a: bindRange('h-a', v => v.toFixed(2), v => ch('alpha', v)), b: bindRange('h-b', v => v.toFixed(3), v => ch('beta', v)),
      g: bindRange('h-g', v => v.toFixed(2), v => ch('gamma', v)), p: bindRange('h-p', v => v.toFixed(2), v => ch('phi', v))
    };
    bindSelect('h-sw', () => invalidate());
    $('#h-opt').onclick = () => {
      const ctx = getCtx(), f = C.hwFit(ctx.y, ctx.nTrain, S.hw.phi);
      Object.assign(S.hw, { alpha: f.alpha, beta: f.beta, gamma: f.gamma });
      this.sl.a.sync(f.alpha); this.sl.b.sync(f.beta); this.sl.g.sync(f.gamma); invalidate();
    };
    $('#h-rst').onclick = () => { Object.assign(S.hw, { alpha: 0.2, beta: 0.01, gamma: 0.1, phi: 0.98 }); this.sl.a.sync(0.2); this.sl.b.sync(0.01); this.sl.g.sync(0.1); this.sl.p.sync(0.98); invalidate(); };
  },
  update() {
    const ctx = getCtx(), prep = getPrep(), ev = getEval(), cv = getCV(), N = ctx.N, nT = ctx.nTrain, P = S.hw;
    ['a', 'b', 'g', 'p'].forEach((k, i) => this.sl[k].sync([P.alpha, P.beta, P.gamma, P.phi][i]));
    const hw = prep.hw, rmse = Math.sqrt(hw.sse / hw.cnt), st = hw.st, m = ev.out.hw.m;
    $('#h-kpis').innerHTML = `
      <div class="kpi"><span class="lab">Training RMSE, 1 day ahead</span><b>${fmt(rmse, 2)}</b><small>units per day</small></div>
      <div class="kpi"><span class="lab">Held-out RMSE</span><b>${fmt(m.rmse, 2)}</b><small>${ev.H}-day forecast</small></div>
      <div class="kpi"><span class="lab">Held-out MASE</span><b>${fmt(m.mase, 2)}</b><small>below 1 beats seasonal naive</small></div>
      <div class="kpi"><span class="lab">Level ℓ and trend b</span><b>${fmt(st.l, 1)}</b><small>trend ${st.b >= 0 ? '+' : ''}${st.b.toFixed(3)} per day</small></div>`;
    $('#h-eq').textContent =
`level     ℓ(t) = α·(y(t) − s(t−7)) + (1−α)·(ℓ(t−1) + φ·b(t−1))
trend     b(t) = β·(ℓ(t) − ℓ(t−1)) + (1−β)·φ·b(t−1)
weekly    s(t) = γ·(y(t) − ℓ(t−1) − φ·b(t−1)) + (1−γ)·s(t−7)
forecast  ŷ(t+h) = ℓ(t) + (φ + φ² + … + φʰ)·b(t) + s(t+h−7·⌈h/7⌉)

now: α=${P.alpha.toFixed(2)}  β=${P.beta.toFixed(3)}  γ=${P.gamma.toFixed(2)}  φ=${P.phi.toFixed(2)}`;
    $('#h-note').textContent = P.phi > 0.995 ? 'With φ near 1 the trend never fades, so long forecasts keep climbing or falling.' : 'This model has a weekly cycle only. It cannot see the yearly season, so long forecasts drift away from it.';
    const a = Math.max(0, nT - 70), xs = idxs(a, N), sig = cv.res.hw.sigma;
    const fitS = idxs(a, nT).map(i => hw.fit[i]), fc = Array.from(ev.out.hw.fc), fx = idxs(nT, N);
    chart($('#ch-hw'), { h: 290, x: { min: a, max: N - 1, ticks: dateTicks(ctx.startMs, a, N - 1, 7) }, y: { title: 'units per day', min: 0 }, label: 'Holt-Winters fit and forecast',
      layers: [
        { type: 'vspan', x0: nT, x1: N - 1, label: 'held out' },
        { type: 'band', xs: fx, lo: fc.map(v => Math.max(0, v - 1.96 * sig)), hi: fc.map(v => v + 1.96 * sig), color: 'var(--s2)', opacity: .18 },
        { type: 'line', name: 'Actual', xs, ys: xs.map(i => ctx.y[i]), color: 'var(--ink)', w: 1.2 },
        { type: 'line', name: 'One-day-ahead fit', xs: idxs(a, nT), ys: fitS, color: 'var(--s1)', w: 1.8 },
        { type: 'line', name: 'Forecast with 95% band', xs: fx, ys: fc, color: 'var(--s2)', w: 2.2 }
      ],
      tip: i => { if (i < a || i >= N) return ''; return `<b>${dateStr(ctx, i)}</b>` + tipRows([['actual', fmt(ctx.y[i], 1)], i < nT ? ['fit', fmt(hw.fit[i], 1)] : ['forecast', fmt(fc[i - nT], 1)]]); } });
    const dn = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'], ord = [1, 2, 3, 4, 5, 6, 0];
    const sv = ord.map(w => { for (let k = 0; k < 7; k++) if (C.dow(ctx.startMs, k) === w) return st.s[k]; });
    chart($('#ch-seas'), { h: 210, x: { min: -0.6, max: 6.6, ticks: dn.map((l, i) => ({ v: i, label: l })) }, y: { zero: false, min: Math.min(...sv, 0) * 1.25 - 0.5, max: Math.max(...sv, 0) * 1.25 + 0.5 }, legend: false, label: 'Learned weekday offsets',
      layers: [{ type: 'hline', y: 0, color: 'var(--muted)', dash: '2 3' }, { type: 'bars', xs: [0, 1, 2, 3, 4, 5, 6], ys: sv, w: 26, colors: sv.map(v => v >= 0 ? 'var(--s1)' : 'var(--s2)') }],
      tip: i => dn[i] ? `<b>${dn[i]}</b> ${sv[i] >= 0 ? '+' : ''}${fmt(sv[i], 1)} units` : '' });
    const which = $('#h-sw').value, grid = [], rng = which === 'beta' ? [0, 0.3] : which === 'gamma' ? [0, 0.99] : [0.01, 0.99];
    for (let k = 0; k <= 60; k++) {
      const v = rng[0] + (rng[1] - rng[0]) * k / 60, q = { alpha: P.alpha, beta: P.beta, gamma: P.gamma }; q[which] = v;
      const r = C.hwRun(ctx.y, nT, q.alpha, q.beta, q.gamma, P.phi); grid.push([v, Math.sqrt(r.sse / r.cnt)]);
    }
    const cur = P[which], curE = (() => { const r = C.hwRun(ctx.y, nT, P.alpha, P.beta, P.gamma, P.phi); return Math.sqrt(r.sse / r.cnt); })();
    const best = grid.reduce((a, b) => b[1] < a[1] ? b : a);
    chart($('#ch-sse'), { h: 210, x: { min: rng[0], max: rng[1], ticks: niceTicks(rng[0], rng[1], 5), fmt: v => v.toFixed(2) }, y: { zero: false, fmt: v => v.toFixed(1), title: 'training RMSE' }, legend: false, label: 'Error against smoothing weight',
      layers: [
        { type: 'line', xs: grid.map(g => g[0]), ys: grid.map(g => g[1]), color: 'var(--s1)', w: 2 },
        { type: 'pts', xs: [best[0]], ys: [best[1]], color: 'var(--s3)', r: 4.5 },
        { type: 'pts', xs: [cur], ys: [curE], color: 'var(--ink)', r: 4.5 }
      ],
      tip: v => { const k = Math.max(0, Math.min(60, Math.round((v - rng[0]) / (rng[1] - rng[0]) * 60))); return `<b>${which} = ${grid[k][0].toFixed(2)}</b> RMSE ${grid[k][1].toFixed(2)}`; }, snap: false });
  }
};
