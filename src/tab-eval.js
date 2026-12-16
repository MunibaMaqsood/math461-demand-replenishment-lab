/* ============================================================
   Evaluate tab: held-out test, rolling-origin CV, residual diagnostics, validation checklist
   ============================================================ */
function getGDCheck() {
  const ctx = getCtx(), fit = getPrep().reg;
  return cached('gdcheck', [baseKey(ctx), ctx.regCfg], () => {
    const A = C.gramMatrix(fit.X, fit.n, fit.p, fit.lambda), lr = 1 / C.lambdaMax(A, fit.p), it = 4000;
    const gd = C.ridgeGD(fit.X, fit.yv, fit.n, fit.p, fit.lambda, lr, it);
    let dw = 0; for (let j = 0; j < fit.p; j++) dw = Math.max(dw, Math.abs(gd.W[it * fit.p + j] - fit.w[j]));
    return { dw, lr };
  });
}
const Z = { 80: 1.2816, 95: 1.96 };

TABS.evaluate = {
  build() {
    $('#tab-evaluate').innerHTML = `
      <div class="head"><span class="lab">Step 4 · Model evaluation and scientific validation</span><h2>Does the forecast hold up on days it has not seen?</h2>
        <p>Training error flatters a model. Three independent checks follow: a held-out test at the end of the history, rolling-origin cross-validation inside the training period, and a look at the residuals themselves.</p></div>
      <div class="card"><h3>1. Held-out test</h3>
        <p class="sub" id="e-sub"></p><div id="ch-ho" style="margin-top:10px"></div>
        <div class="tw" style="margin-top:12px"><table class="t" id="e-table"></table></div>
        <p class="note" style="margin-top:10px">MASE divides the error by the in-sample error of the seasonal naive forecast, so it stays meaningful when demand is low or zero. Below 1 beats that simple rule. sMAPE ignores days where both forecast and actual are zero.</p>
      </div>
      <div class="card"><h3>2. Rolling-origin cross-validation</h3>
        <p class="sub">Six forecast origins inside the training period, 14 days ahead each. Every origin refits the regression and re-optimizes Holt-Winters using only earlier data. Random shuffling would leak the future into training, so folds always move forward in time.</p>
        <div class="grid" style="margin-top:10px"><div id="ch-cv"></div><div class="tw"><table class="t" id="e-cvt"></table></div></div>
      </div>
      <div class="card"><h3>3. Residual diagnostics</h3>
        <label class="fld" style="max-width:280px">Model<select id="e-model"></select></label>
        <div class="kpis" id="e-rk"></div>
        <div class="grid" style="margin-top:14px"><div><p class="sub">Held-out residuals (actual − forecast) with a normal curve of the same mean and spread</p><div id="ch-rh"></div></div><div><p class="sub">Residuals over the held-out days, with ±1.96σ from cross-validation</p><div id="ch-rt"></div></div></div>
        <div class="tw" style="margin-top:12px"><table class="t" id="e-cov"></table></div>
      </div>
      <div class="card"><h3>4. Validation checklist</h3><div class="tw"><table class="t" id="e-check"></table></div></div>`;
    $('#e-model').innerHTML = modelOptions(S.ev.model);
    bindSelect('e-model', v => { S.ev.model = v; invalidate(); });
    $('#ch-ho')._hidden = new Set(['naive', 'snaive', 'ma7']);
  },
  update() {
    const ctx = getCtx(), ev = getEval(), cv = getCV(), nT = ctx.nTrain, N = ctx.N, d = ctx.d;
    const keys = C.MODELS.map(m => m.key), actual = ctx.y.subarray(nT, N);
    $('#e-sub').textContent = `Models are fitted on ${dateStr(ctx, 0)} to ${dateStr(ctx, nT - 1)} and forecast the next ${ev.H} days in one go, from ${dateStr(ctx, nT)} to ${dateStr(ctx, N - 1)}. Click a legend entry to show or hide a model.`;
    const a = Math.max(0, nT - 28), xs = idxs(a, N), fx = idxs(nT, N);
    const layers = [{ type: 'vspan', x0: nT, x1: N - 1, label: 'held out' },
      { type: 'line', name: 'Actual', xs, ys: xs.map(i => ctx.y[i]), color: 'var(--ink)', w: 1.4 }];
    if (d.mu) layers.push({ type: 'line', key: 'truth', name: 'True mean (synthetic)', xs: idxs(a, N), ys: idxs(a, N).map(i => d.mu[i]), color: 'var(--muted)', w: 1.4, dash: '3 3' });
    keys.forEach(k => layers.push({ type: 'line', key: k, name: MODEL_NAME[k], xs: fx, ys: Array.from(ev.out[k].fc), color: MODEL_COL[k], w: k === 'reg' ? 2.2 : 1.7 }));
    chart($('#ch-ho'), { h: 290, x: { min: a, max: N - 1, ticks: dateTicks(ctx.startMs, a, N - 1, 7) }, y: { title: 'units per day', min: 0 }, label: 'Held-out forecasts of every model', layers,
      tip: i => { if (i < a || i >= N) return ''; const hid = $('#ch-ho')._hidden; return `<b>${dateStr(ctx, i)}</b>` + tipRows([['actual', fmt(ctx.y[i], 1)]].concat(i >= nT ? keys.filter(k => !hid.has(k)).map(k => [MODEL_NAME[k], fmt(ev.out[k].fc[i - nT], 1)]) : [])); } });
    const sorted = keys.slice().sort((p, q) => ev.out[p].m.rmse - ev.out[q].m.rmse), best = sorted[0];
    const truthRmse = k => { if (!d.mu) return null; let s = 0; for (let i = nT; i < N; i++) s += (ev.out[k].fc[i - nT] - d.mu[i]) ** 2; return Math.sqrt(s / ev.H); };
    $('#e-table').innerHTML = `<thead><tr><th>Model</th><th class="n">MAE</th><th class="n">RMSE</th><th class="n">sMAPE %</th><th class="n">MASE</th><th class="n">Bias</th><th class="n">RMSE vs naive</th>${d.mu ? '<th class="n">RMSE vs true mean</th>' : ''}</tr></thead><tbody>` +
      sorted.map(k => { const m = ev.out[k].m; return `<tr class="${k === best ? 'best' : ''}"><td>${swatch(k)}${MODEL_NAME[k]}</td><td class="n">${fmt(m.mae, 2)}</td><td class="n">${fmt(m.rmse, 2)}</td><td class="n">${fmt(m.smape, 1)}</td><td class="n">${fmt(m.mase, 2)}</td><td class="n">${m.bias >= 0 ? '+' : ''}${fmt(m.bias, 2)}</td><td class="n">${k === 'naive' ? '–' : (m.rmse / ev.out.naive.m.rmse - 1 >= 0 ? '+' : '−') + Math.abs((m.rmse / ev.out.naive.m.rmse - 1) * 100).toFixed(0) + '%'}</td>${d.mu ? `<td class="n">${fmt(truthRmse(k), 2)}</td>` : ''}</tr>`; }).join('') + '</tbody>';
    /* CV */
    const fl = cv.origins.map((_, i) => i + 1);
    chart($('#ch-cv'), { h: 250, x: { min: 0.6, max: 6.4, ticks: fl.map((f, i) => ({ v: f, label: dateStr(ctx, cv.origins[i]).slice(5) })) }, y: { title: 'RMSE over 14 days', min: 0 }, label: 'Cross-validation RMSE by fold',
      layers: keys.flatMap(k => [{ type: 'line', key: k, name: MODEL_NAME[k], xs: fl, ys: cv.res[k].folds.map(f => f.rmse), color: MODEL_COL[k], w: k === 'reg' ? 2.2 : 1.6 }, { type: 'pts', key: k, xs: fl, ys: cv.res[k].folds.map(f => f.rmse), color: MODEL_COL[k], r: 3 }]),
      tip: f => cv.origins[f - 1] !== undefined ? `<b>origin ${dateStr(ctx, cv.origins[f - 1])}</b>` + tipRows(keys.map(k => [MODEL_NAME[k], fmt(cv.res[k].folds[f - 1].rmse, 2)])) : '' });
    const cvs = keys.slice().sort((p, q) => cv.res[p].mean.rmse - cv.res[q].mean.rmse);
    $('#e-cvt').innerHTML = `<thead><tr><th>Model</th><th class="n">RMSE mean ± sd</th><th class="n">MASE</th><th class="n">Error sd</th></tr></thead><tbody>` +
      cvs.map((k, i) => `<tr class="${i === 0 ? 'best' : ''}"><td>${swatch(k)}${MODEL_NAME[k]}</td><td class="n">${fmt(cv.res[k].mean.rmse, 2)} ± ${fmt(cv.res[k].sd.rmse, 2)}</td><td class="n">${fmt(cv.res[k].mean.mase, 2)}</td><td class="n">${fmt(cv.res[k].sigma, 2)}</td></tr>`).join('') + '</tbody>';
    /* residuals */
    const mk = S.ev.model, fc = ev.out[mk].fc, res = Array.from(actual, (v, i) => v - fc[i]), sig = cv.res[mk].sigma;
    const rm = C.mean(res), rs = C.sd(res), sk = C.skewness(res);
    $('#e-rk').innerHTML = `
      <div class="kpi"><span class="lab">Mean residual</span><b>${rm >= 0 ? '+' : ''}${fmt(rm, 2)}</b><small>0 means no systematic bias</small></div>
      <div class="kpi"><span class="lab">Residual sd</span><b>${fmt(rs, 2)}</b><small>held-out, units per day</small></div>
      <div class="kpi"><span class="lab">Skewness</span><b>${sk >= 0 ? '+' : ''}${sk.toFixed(2)}</b><small>0 for a symmetric normal</small></div>
      <div class="kpi"><span class="lab">Error sd, cross-validated</span><b>${fmt(sig, 2)}</b><small>used for intervals and safety stock</small></div>`;
    const hs = histogram(res, 14), curve = arr(k => k, 61).map(k => { const x = hs.lo + (hs.hi - hs.lo) * k / 60; return [x, res.length * hs.w * C.normPdf((x - rm) / (rs || 1)) / (rs || 1)]; });
    chart($('#ch-rh'), { h: 230, x: { min: hs.lo, max: hs.hi }, y: { title: 'days' }, legend: false, label: 'Residual histogram',
      layers: [{ type: 'bars', xs: hs.centers, ys: hs.cnt, wx: hs.w, color: 'var(--s1)', gap: 1 }, { type: 'line', xs: curve.map(c => c[0]), ys: curve.map(c => c[1]), color: 'var(--s2)', w: 2 }],
      tip: v => { const k = Math.floor((v - hs.lo) / hs.w); return hs.cnt[k] !== undefined ? `<b>${fmt(hs.lo + k * hs.w, 1)} to ${fmt(hs.lo + (k + 1) * hs.w, 1)}</b> ${hs.cnt[k]} days` : ''; }, snap: false });
    const rx = fx;
    chart($('#ch-rt'), { h: 230, x: { min: nT, max: N - 1, ticks: dateTicks(ctx.startMs, nT, N - 1, 5) }, y: { zero: false, title: 'residual' }, legend: false, label: 'Residuals over time',
      layers: [{ type: 'hline', y: 0, color: 'var(--muted)', dash: '2 3' }, { type: 'hline', y: 1.96 * sig, color: 'var(--s2)' }, { type: 'hline', y: -1.96 * sig, color: 'var(--s2)' },
        { type: 'bars', xs: rx, ys: res, w: 4, color: 'var(--s1)', gap: 0 }],
      tip: i => res[i - nT] !== undefined ? `<b>${dateStr(ctx, i)}</b> residual ${res[i - nT] >= 0 ? '+' : ''}${fmt(res[i - nT], 1)}` : '' });
    const cov = lv => { let c = 0; for (let i = 0; i < ev.H; i++) if (Math.abs(res[i]) <= Z[lv] * sig) c++; return c / ev.H; };
    const c80 = cov(80), c95 = cov(95);
    const verdict = (c, nom) => Math.abs(c - nom) <= 0.1 ? '<span class="pill good">close</span>' : c < nom ? '<span class="pill bad">too narrow</span>' : '<span class="pill warn">too wide</span>';
    $('#e-cov').innerHTML = `<thead><tr><th>Prediction interval (forecast ± z × sd)</th><th class="n">Nominal</th><th class="n">Held-out coverage</th><th>Verdict</th></tr></thead><tbody>
      <tr><td>80% (z = 1.28)</td><td class="n">80%</td><td class="n">${pct(c80, 0)}</td><td>${verdict(c80, 0.8)}</td></tr>
      <tr><td>95% (z = 1.96)</td><td class="n">95%</td><td class="n">${pct(c95, 0)}</td><td>${verdict(c95, 0.95)}</td></tr></tbody>`;
    /* checklist */
    const gc = getGDCheck(), dm = ev.out[best].m, sNaive = ev.out.naive.m.rmse;
    const item = (ok, name, detail, warn) => `<tr><td>${ok ? '<span class="pill good">pass</span>' : warn ? '<span class="pill warn">note</span>' : '<span class="pill bad">fail</span>'}</td><td class="wrapc">${name}</td><td class="wrapc" style="color:var(--muted)">${detail}</td></tr>`;
    $('#e-check').innerHTML = `<thead><tr><th></th><th>Check</th><th>Result</th></tr></thead><tbody>` +
      item(true, 'Chronological split', `Training ends ${dateStr(ctx, nT - 1)}. Testing starts ${dateStr(ctx, nT)}. No shuffling.`) +
      item(dm.rmse < sNaive, 'Beats the naive baseline', `${MODEL_NAME[best]} RMSE ${fmt(dm.rmse, 2)} against ${fmt(sNaive, 2)} for last value.`) +
      item(ev.out.reg.m.mase < 1, 'Beats seasonal naive (MASE below 1)', `Regression MASE ${fmt(ev.out.reg.m.mase, 2)}, Holt-Winters ${fmt(ev.out.hw.m.mase, 2)}.`) +
      item(gc.dw < 1e-3, 'Gradient descent reaches the normal-equation weights', `With η = 1/λmax and 4000 steps the largest weight gap is ${gc.dw.toExponential(1)}.`) +
      item(Math.abs(rm) < 0.25 * rs, 'Residuals are not biased', `Mean residual ${fmt(rm, 2)} is ${fmt(Math.abs(rm) / (rs || 1), 2)} residual sd for ${MODEL_NAME[mk]}.`) +
      item(Math.abs(c95 - 0.95) <= 0.1, '95% interval covers about 95%', `Observed ${pct(c95, 0)} of held-out days for ${MODEL_NAME[mk]}.`) +
      item(false, 'Cleaning window touches the test period', 'Outlier and gap repair uses a centred three-week window, so the last three training weeks and the test days are lightly informed by each other. A live system would use a trailing window.', true) + '</tbody>';
  }
};
