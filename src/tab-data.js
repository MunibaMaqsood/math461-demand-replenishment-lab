/* ============================================================
   Overview and Data tabs
   ============================================================ */
function acf(y, n, maxLag) {
  const m = C.mean(Array.from(y.subarray(0, n)));
  let v = 0; for (let i = 0; i < n; i++) v += (y[i] - m) * (y[i] - m);
  const out = [];
  for (let k = 1; k <= maxLag; k++) { let s = 0; for (let t = 0; t + k < n; t++) s += (y[t] - m) * (y[t + k] - m); out.push(s / v); }
  return out;
}
function histogram(vals, bins) {
  const lo = Math.min(...vals), hi = Math.max(...vals), w = (hi - lo) / bins || 1, cnt = new Array(bins).fill(0);
  vals.forEach(v => { cnt[Math.min(bins - 1, Math.floor((v - lo) / w))]++; });
  return { lo, hi, w, cnt, centers: cnt.map((_, i) => lo + (i + 0.5) * w) };
}

TABS.overview = {
  build() {
    $('#tab-overview').innerHTML = `
      <div class="hero">
        <span class="lab">MATH 461 · Fundamentals of Machine Learning · CASPAM Website Competition 2026</span>
        <h1>Forecast the demand, then decide what to order.</h1>
        <p>A working laboratory for demand prediction and replenishment. Pick a product, clean its sales history, train models written from scratch, test them on weeks they have never seen, and turn the forecast error into a reorder point you can defend.</p>
      </div>
      <div class="card"><div class="tw"><table class="t" id="ov-prof"></table></div></div>
      <div class="kpis" id="ov-kpis"></div>
      <div class="grid">
        <div class="card"><h3>Purpose and learning objectives</h3>
          <p class="sub">After working through this site a visitor can:</p>
          <ol style="margin:8px 0 0;padding-left:1.2em;font-size:.9rem">
            <li>Fit a linear model by gradient descent and explain the loss, the gradient and the learning rate.</li>
            <li>Find gaps and outliers in sales data and judge how each repair changes the error.</li>
            <li>Validate a forecast honestly with a held-out test and rolling-origin folds.</li>
            <li>Compare models against simple baselines using RMSE, MAE, sMAPE and MASE.</li>
            <li>Turn forecast uncertainty into safety stock, a reorder point and an order quantity.</li>
            <li>Stress-test an ordering policy under new conditions and across simulated futures.</li></ol></div>
        <div class="card"><h3>From problem to decision</h3>
          <div class="chain" style="margin-top:10px"><a href="#overview">Problem</a><i>→</i><a href="#data">Data</a><i>→</i><a href="#regression">Features</a><i>→</i><a href="#smoothing">Model</a><i>→</i><a href="#evaluate">Validation</a><i>→</i><a href="#evaluate">Evaluation</a><i>→</i><a href="#evaluate">Interpretation</a><i>→</i><a href="#replenish">Digital artifact</a><i>→</i><a href="#replenish">Decision</a></div>
          <p class="sub" style="margin-top:12px">The problem is stockouts and excess stock. The digital artifact is the replenishment advisor: it names the order to place today.</p>
          <p class="note warn" style="margin-top:8px">Educational demonstration on synthetic data. This is not a production forecasting or inventory system.</p></div>
      </div>
      <div class="card"><h3>Official rubric, 100 marks: where this site stands</h3>
        <p class="sub">An honest self-assessment against the competition rubric. See <a href="#coverage">Coverage</a> for the full list of missing topics.</p>
        <div class="tw" style="margin-top:10px"><table class="t"><thead><tr><th>Criterion</th><th class="n">Marks</th><th>Status</th><th>Evidence</th></tr></thead><tbody>
        ${OFFICIAL_RUBRIC.map(r => `<tr><td class="wrapc">${r[0]}</td><td class="n">${r[1]}</td><td>${stPill(r[3])}</td><td class="wrapc"><a href="#${r[4]}">${r[2]}</a></td></tr>`).join('')}
        </tbody></table></div>
      </div>
      <p class="note">All three products are synthetic. The generator is written in this page, so the true demand curve is known and every validation can be checked against it. Use the upload button on the Data tab to try your own daily sales file.</p>`;
  },
  update() {
    const ctx = getCtx(), ev = getEval(), rep = getRep();
    const pr = (k, v) => `<tr><th>${k}</th><td class="wrapc">${isSet(v) ? v : `<span class="pill warn">${v || 'to be added'}</span>`}</td></tr>`;
    $('#ov-prof').innerHTML = '<tbody>' + pr('Student', PROFILE.name) + pr('Roll number', PROFILE.roll) + pr('Programme', PROFILE.program) + pr('Website · GitHub', (PROFILE.website || 'website to be added') + ' · ' + (PROFILE.github || 'GitHub to be added')) + '</tbody>';
    const keys = C.MODELS.map(m => m.key).sort((a, b) => ev.out[a].m.rmse - ev.out[b].m.rmse);
    const best = keys[0], gain = 1 - ev.out[best].m.rmse / ev.out.naive.m.rmse;
    const costCut = 1 - rep.fc.kpi.total / rep.static0.kpi.total;
    $('#ov-kpis').innerHTML = `
      <div class="kpi"><span class="lab">Best held-out model</span><b style="font-size:1.05rem">${swatch(best)}${MODEL_NAME[best]}</b><small>RMSE ${fmt(ev.out[best].m.rmse, 1)} units/day over ${ev.H} unseen days</small></div>
      <div class="kpi ${gain > 0 ? 'good' : 'bad'}"><span class="lab">Error vs naive forecast</span><b>${gain > 0 ? '−' : '+'}${Math.abs(gain * 100).toFixed(0)}%</b><small>RMSE of ${MODEL_NAME[best].toLowerCase()} against last-value</small></div>
      <div class="kpi"><span class="lab">Fill rate, forecast-driven</span><b>${pct(rep.fc.kpi.fill)}</b><small>${pct(rep.static0.kpi.fill)} with a fixed reorder point</small></div>
      <div class="kpi ${costCut > 0 ? 'good' : 'warn'}"><span class="lab">Inventory cost vs fixed policy</span><b>${costCut > 0 ? '−' : '+'}${Math.abs(costCut * 100).toFixed(0)}%</b><small>${money(rep.fc.kpi.total)} against ${money(rep.static0.kpi.total)}</small></div>`;
  }
};

TABS.data = {
  build() {
    $('#tab-data').innerHTML = `
      <div class="head"><span class="lab">Step 1 · Data understanding and preprocessing</span><h2>What is in the sales history?</h2>
        <p>Real sales logs have gaps and one-off spikes. Models trained on them learn the mistakes. Flag the bad days, choose a repair, and see what structure is left.</p></div>
      <div class="split">
        <div class="stack">
          <div class="card"><h3>Cleaning rules</h3>
            ${slider('d-thr', 'Outlier threshold (robust z)', 2.5, 8, 0.5, S.clean.thr)}
            <label class="fld">Outlier treatment<select id="d-out"><option value="median">Replace with weekday median</option><option value="cap">Cap at the threshold</option><option value="keep">Keep as recorded</option></select></label>
            <label class="fld">Missing days<select id="d-miss"><option value="wmedian">Weekday median</option><option value="interp">Linear interpolation</option><option value="zero">Fill with zero (harmful)</option></select></label>
            <p class="note">A day is an outlier when it sits more than the threshold above or below the median of the same weekday over the three weeks either side, measured in robust standard deviations (MAD). Promotion days are never flagged.</p>
          </div>
          <div class="card"><h3>Your own data</h3>
            <p class="sub">CSV with a date column and a demand column, one row per day, at least 120 days.</p>
            <div class="btns"><input type="file" id="d-file" accept=".csv,.txt" aria-label="Upload CSV"></div>
            <p class="err" id="d-err" hidden></p>
          </div>
          <div class="card"><h3>Summary</h3><div class="kpis" id="d-kpis" style="grid-template-columns:1fr 1fr"></div><p class="note" id="d-check" style="margin-top:10px"></p></div>
        </div>
        <div class="stack">
          <div class="card"><h3>Daily demand</h3><p class="sub">Hover for values. Marks show what the cleaner found.</p><div id="ch-raw"></div></div>
          <div class="grid">
            <div class="card"><h3>Weekly pattern</h3><p class="sub">Mean demand by weekday</p><div id="ch-dow"></div></div>
            <div class="card"><h3>Yearly pattern</h3><p class="sub">Mean demand by calendar month</p><div id="ch-mon"></div></div>
            <div class="card"><h3>Autocorrelation</h3><p class="sub">Correlation of demand with itself k days later. Spikes at 7, 14, 21 and 28 mean a weekly cycle.</p><div id="ch-acf"></div></div>
            <div class="card"><h3>Distribution</h3><p class="sub">Histogram of daily demand (cleaned)</p><div id="ch-hist"></div></div>
          </div>
          <div class="card"><h3>Flagged days</h3><div class="tw"><table class="t" id="d-table"></table></div></div>
        </div>
      </div>`;
    $('#d-out').value = S.clean.outlier; $('#d-miss').value = S.clean.missing;
    bindRange('d-thr', v => v.toFixed(1), v => { S.clean.thr = v; invalidate(); });
    bindSelect('d-out', v => { S.clean.outlier = v; invalidate(); });
    bindSelect('d-miss', v => { S.clean.missing = v; invalidate(); });
    $('#d-file').addEventListener('change', e => {
      const f = e.target.files[0]; if (!f) return;
      const rd = new FileReader();
      rd.onload = () => {
        try {
          const d = C.parseCsv(String(rd.result)); d.stamp = Date.now();
          UPLOAD = d; S.product = 'upload';
          $('#d-err').hidden = true; refreshProductSelect(); invalidate();
        } catch (err) { $('#d-err').textContent = err.message; $('#d-err').hidden = false; }
      };
      rd.readAsText(f);
    });
  },
  update() {
    const ctx = getCtx(), d = ctx.d, cl = ctx.cl, N = ctx.N;
    const xs = idxs(0, N);
    const xr = { min: 0, max: N - 1, ticks: dateTicks(ctx.startMs, 0, N - 1, 8) };
    const outIdx = [], missIdx = [];
    cl.flags.forEach((f, i) => { if (f === 2) outIdx.push(i); if (f === 1) missIdx.push(i); });
    chart($('#ch-raw'), {
      h: 280, x: xr, y: { title: 'units per day' }, label: 'Daily demand, raw and cleaned',
      layers: [
        { type: 'vspan', x0: ctx.nTrain, x1: N - 1, label: 'held-out test' },
        { type: 'line', name: 'Raw as recorded', xs, ys: Array.from(d.raw), color: 'var(--muted)', w: 1, op: .8 },
        { type: 'line', name: 'Cleaned', xs, ys: Array.from(ctx.y), color: 'var(--accent)', w: 1.5 },
        { type: 'pts', name: 'Outlier flagged', xs: outIdx, ys: outIdx.map(i => d.raw[i]), color: 'var(--s8)', r: 3.6 },
        { type: 'pts', name: 'Missing day', xs: missIdx, ys: missIdx.map(() => 0), color: 'var(--s4)', shape: 'tick' }
      ],
      tip: i => { if (i < 0 || i >= N) return ''; return `<b>${dateStr(ctx, i)}</b>` + tipRows([['recorded', isFinite(d.raw[i]) ? fmt(d.raw[i]) : 'missing'], ['cleaned', fmt(ctx.y[i], 1)], cl.flags[i] ? ['flag', cl.flags[i] === 2 ? 'outlier' : 'missing'] : null]); }
    });
    /* weekday profile (Mon..Sun) */
    const sumD = new Array(7).fill(0), cntD = new Array(7).fill(0), sumM = new Array(12).fill(0), cntM = new Array(12).fill(0);
    for (let i = 0; i < N; i++) { const w = C.dow(ctx.startMs, i), mth = new Date(ctx.startMs + i * C.DAY).getUTCMonth(); sumD[w] += ctx.y[i]; cntD[w]++; sumM[mth] += ctx.y[i]; cntM[mth]++; }
    const order = [1, 2, 3, 4, 5, 6, 0], dn = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
    const dv = order.map(k => sumD[k] / cntD[k]);
    chart($('#ch-dow'), { h: 200, x: { min: -0.6, max: 6.6, ticks: dn.map((l, i) => ({ v: i, label: l })) }, y: {}, legend: false, label: 'Mean demand by weekday',
      layers: [{ type: 'bars', xs: [0, 1, 2, 3, 4, 5, 6], ys: dv, color: 'var(--accent)', w: 26 }],
      tip: i => dn[i] ? `<b>${dn[i]}</b> ${fmt(dv[i], 1)} units` : '' });
    const mv = sumM.map((s, k) => cntM[k] ? s / cntM[k] : NaN);
    chart($('#ch-mon'), { h: 200, x: { min: -0.6, max: 11.6, ticks: MON.map((l, i) => ({ v: i, label: l[0] })) }, y: {}, legend: false, label: 'Mean demand by month',
      layers: [{ type: 'bars', xs: arr(i => i, 12), ys: mv, color: 'var(--s1)', w: 16 }],
      tip: i => MON[i] ? `<b>${MON[i]}</b> ${fmt(mv[i], 1)} units` : '' });
    const ac = acf(ctx.y, ctx.nTrain, 28);
    chart($('#ch-acf'), { h: 200, x: { min: 0, max: 29, ticks: [1, 7, 14, 21, 28] }, y: { min: Math.min(-0.2, ...ac) - 0.05, max: 1, zero: false, fmt: v => v.toFixed(1) }, legend: false, label: 'Autocorrelation',
      layers: [{ type: 'bars', xs: arr(i => i + 1, 28), ys: ac, w: 9, colors: ac.map((_, i) => (i + 1) % 7 === 0 ? 'var(--accent)' : 'var(--muted)') }],
      tip: k => (k >= 1 && k <= 28) ? `<b>lag ${k}</b> r = ${ac[k - 1].toFixed(2)}` : '' });
    const hs = histogram(Array.from(ctx.y.subarray(0, N)), 24);
    chart($('#ch-hist'), { h: 200, x: { min: hs.lo, max: hs.hi }, y: {}, legend: false, label: 'Histogram of daily demand',
      layers: [{ type: 'bars', xs: hs.centers, ys: hs.cnt, wx: hs.w, color: 'var(--s7)', gap: 1 }],
      tip: v => { const k = Math.floor((v - hs.lo) / hs.w); return hs.cnt[k] !== undefined ? `<b>${fmt(hs.lo + k * hs.w)}–${fmt(hs.lo + (k + 1) * hs.w)}</b> ${hs.cnt[k]} days` : ''; }, snap: false });
    /* summary */
    const yy = Array.from(ctx.y);
    $('#d-kpis').innerHTML = `
      <div class="kpi"><span class="lab">Days</span><b>${N}</b><small>${dateStr(ctx, 0)} to ${dateStr(ctx, N - 1)}</small></div>
      <div class="kpi"><span class="lab">Mean per day</span><b>${fmt(C.mean(yy), 1)}</b><small>sd ${fmt(C.sd(yy), 1)}</small></div>
      <div class="kpi warn"><span class="lab">Missing</span><b>${cl.nMiss}</b><small>${pct(cl.nMiss / N)} of days</small></div>
      <div class="kpi warn"><span class="lab">Outliers</span><b>${cl.nOut}</b><small>${pct(cl.nOut / N)} of days</small></div>`;
    if (d.synthetic) {
      const inj = d.injected, hitM = inj.missing.filter(i => cl.flags[i] === 1).length, hitO = inj.outlier.filter(i => cl.flags[i] === 2).length;
      const fp = outIdx.filter(i => !inj.outlier.includes(i)).length;
      $('#d-check').textContent = `Check against the generator: ${hitO} of ${inj.outlier.length} injected spikes caught, ${hitM} of ${inj.missing.length} injected gaps found, ${fp} ordinary days flagged by mistake. Lower the threshold to catch more spikes and accept more false alarms.`;
    } else $('#d-check').textContent = 'Uploaded series: there is no ground truth to check the cleaner against, so inspect the flagged days below.';
    const rows = cl.flags.map((f, i) => f ? i : -1).filter(i => i >= 0).slice(0, 12);
    $('#d-table').innerHTML = `<thead><tr><th>Date</th><th>Weekday</th><th class="n">Recorded</th><th class="n">Weekday median</th><th>Flag</th><th class="n">Used</th></tr></thead><tbody>` +
      rows.map(i => `<tr><td>${dateStr(ctx, i)}</td><td>${C.dow(ctx.startMs, i) >= 0 ? dn[(C.dow(ctx.startMs, i) + 6) % 7] : ''}</td><td class="n">${isFinite(d.raw[i]) ? fmt(d.raw[i]) : '–'}</td><td class="n">${fmt(cl.med[i], 1)}</td><td>${cl.flags[i] === 2 ? '<span class="pill bad">outlier</span>' : '<span class="pill warn">missing</span>'}</td><td class="n">${fmt(ctx.y[i], 1)}</td></tr>`).join('') +
      (rows.length ? '' : '<tr><td colspan="6">No days flagged at this threshold.</td></tr>') + '</tbody>';
  }
};
