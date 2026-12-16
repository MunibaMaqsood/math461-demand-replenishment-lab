/* ============================================================
   Replenish tab (policy simulator, recommendation, Monte Carlo) and What-if tab
   ============================================================ */
function getLTD() {
  const ctx = getCtx(), L = S.rep.L;
  return cached('ltd', [baseKey(ctx), ctx.regCfg, ctx.hw, S.rep.model, L], () => {
    const onl = C.makeOnline(S.rep.model, ctx, getPrep(), ctx.nTrain, ctx.y), errs = [];
    for (let t = ctx.nTrain; t < ctx.N - L; t++) {
      onl.advance();
      let act = 0; for (let i = 1; i <= L; i++) act += ctx.y[t + i];
      errs.push(act - onl.lead(L));
    }
    return { rmse: Math.sqrt(C.mean(errs.map(e => e * e))), bias: C.mean(errs), n: errs.length };
  });
}
let MC = null;

const kpiRow = k => `
  <div class="kpi"><span class="lab">Fill rate</span><b>${pct(k.fill)}</b><small>${fmt(k.lost)} of ${fmt(k.demand)} units lost</small></div>
  <div class="kpi"><span class="lab">Days in stock</span><b>${pct(k.avail)}</b><small>days without any stockout</small></div>
  <div class="kpi"><span class="lab">Average on hand</span><b>${fmt(k.avgInv)}</b><small>${k.nOrders} orders placed</small></div>
  <div class="kpi"><span class="lab">Total cost</span><b>${money(k.total)}</b><small>hold ${money(k.holdCost)} · order ${money(k.orderCost)} · stockout ${money(k.stockCost)}</small></div>`;

TABS.replenish = {
  build() {
    const ctx = getCtx();
    $('#tab-replenish').innerHTML = `
      <div class="head"><span class="lab">Step 5 · Real-world application and decision support</span><h2>How much to order, and when?</h2>
        <p>The simulator replays the held-out days. Each evening it forecasts demand over the supplier lead time, adds a safety stock sized by the forecast error, and orders in EOQ-sized lots when the inventory position falls to that reorder point. Demand it cannot meet is lost.</p></div>
      <div class="split">
        <div class="stack">
          <div class="card"><h3>Policy</h3>
            <label class="fld">Forecast model<select id="p-model"></select></label>
            ${slider('p-L', 'Supplier lead time L (days)', 1, 21, 1, S.rep.L)}
            ${slider('p-sl', 'Target service level', 0.8, 0.999, 0.001, S.rep.service)}
          </div>
          <div class="card"><h3>Costs</h3>
            <p class="sub" id="p-unit"></p>
            ${slider('p-h', 'Holding cost, % of unit cost per year', 5, 60, 1, S.rep.holdRate * 100)}
            ${slider('p-K', 'Cost per order K', 5, 200, 5, S.rep.K)}
            ${slider('p-pen', 'Lost-sale cost per unit, × unit cost', 0, 3, 0.1, S.rep.penFrac)}
          </div>
        </div>
        <div class="stack">
          <div class="card" id="p-rec"></div>
          <div class="card"><h3>Simulated inventory over the held-out days</h3><div class="kpis" id="p-kpis" style="margin-bottom:12px"></div><div id="ch-inv"></div></div>
          <div class="card"><h3>The numbers behind the order rule</h3><div id="p-math"></div></div>
          <div class="card"><h3>Is the forecast-driven policy worth it?</h3>
            <p class="sub">All three policies use the same order lot Q and replay the same demand. They differ only in how the reorder point is set.</p>
            <div class="tw" style="margin-top:10px"><table class="t" id="p-cmp"></table></div></div>
          <div class="card"><h3>Monte Carlo: 200 alternative futures</h3>
            <p class="sub" id="p-mc-sub"></p>
            <div class="btns"><button class="btn" id="p-mc">Run 200 simulations</button></div>
            <div class="grid" style="margin-top:12px"><div><p class="sub">Total cost</p><div id="ch-mc1"></div></div><div><p class="sub">Fill rate</p><div id="ch-mc2"></div></div></div>
            <div class="tw" style="margin-top:10px"><table class="t" id="p-mct"></table></div></div>
        </div>
      </div>`;
    $('#p-model').innerHTML = modelOptions(S.rep.model);
    bindSelect('p-model', v => { S.rep.model = v; invalidate(); });
    const ch = (k, v) => { S.rep[k] = v; invalidate(); };
    bindRange('p-L', v => v + ' d', v => ch('L', v));
    bindRange('p-sl', v => (v * 100).toFixed(1) + '%', v => ch('service', v));
    bindRange('p-h', v => v + '%', v => ch('holdRate', v / 100));
    bindRange('p-K', v => '$' + v, v => ch('K', v));
    bindRange('p-pen', v => v.toFixed(1) + '×', v => ch('penFrac', v));
    $('#p-mc').onclick = () => {
      const ctx = getCtx(), cfg = repCfg(), btn = $('#p-mc'); btn.disabled = true; btn.textContent = 'Running…';
      setTimeout(() => {
        const res = C.monteCarlo(ctx, getPrep(), ctx.nTrain, cfg, refMean(ctx), 200, 11);
        MC = { key: JSON.stringify([baseKey(ctx), ctx.regCfg, ctx.hw, S.rep]), res };
        btn.disabled = false; btn.textContent = 'Run 200 simulations'; this.drawMC();
      }, 30);
    };
  },
  drawMC() {
    const ctx = getCtx(), key = JSON.stringify([baseKey(ctx), ctx.regCfg, ctx.hw, S.rep]);
    const fresh = MC && MC.key === key;
    $('#p-mc-sub').textContent = `Each future keeps the ${ctx.d.synthetic ? 'true underlying demand curve' : 'fitted demand curve'} for the held-out days and adds noise resampled from the history. Every policy replays every future.` + (MC && !fresh ? ' Settings changed since the last run. Run again to refresh.' : '');
    if (!MC) { ['#ch-mc1', '#ch-mc2', '#p-mct'].forEach(s => { $(s).innerHTML = ''; }); return; }
    const ks = ['fc', 'staticSS', 'static0'], lab = { fc: 'Forecast-driven', staticSS: 'Static + SS', static0: 'Static' };
    const stat = (k, f) => { const v = MC.res[k].map(f); return { lo: C.quantile(v, 0.1), hi: C.quantile(v, 0.9), mid: C.quantile(v, 0.5), mean: C.mean(v) }; };
    const make = (f, title, fm) => {
      const st = ks.map(k => stat(k, f));
      return { h: 230, x: { min: -0.6, max: 2.6, ticks: ks.map((k, i) => ({ v: i, label: lab[k] })) }, y: { title, fmt: fm, zero: title !== 'fill rate' }, legend: false, label: title,
        layers: [{ type: 'range', xs: [0, 1, 2], lo: st.map(s => s.lo), hi: st.map(s => s.hi), mid: st.map(s => s.mid), mean: st.map(s => s.mean), colors: ks.map(k => POLICY_COL[k]), w: 34 }],
        tip: i => ks[i] ? `<b>${POLICY_NAME[ks[i]]}</b>` + tipRows([['10th pct', fm(st[i].lo)], ['median', fm(st[i].mid)], ['mean', fm(st[i].mean)], ['90th pct', fm(st[i].hi)]]) : '' };
    };
    chart($('#ch-mc1'), make(k => k.total, 'total cost', v => money(v)));
    chart($('#ch-mc2'), make(k => k.fill, 'fill rate', v => pct(v, 1)));
    $('#p-mct').innerHTML = `<thead><tr><th>Policy</th><th class="n">Mean cost</th><th class="n">Cost 10–90%</th><th class="n">Mean fill rate</th><th class="n">Fill rate 10–90%</th></tr></thead><tbody>` +
      ks.map(k => { const c = stat(k, x => x.total), f = stat(k, x => x.fill); return `<tr><td><span class="sw" style="background:${POLICY_COL[k]}"></span>${POLICY_NAME[k]}</td><td class="n">${money(c.mean)}</td><td class="n">${money(c.lo)} to ${money(c.hi)}</td><td class="n">${pct(f.mean)}</td><td class="n">${pct(f.lo)} to ${pct(f.hi)}</td></tr>`; }).join('') + '</tbody>';
  },
  update() {
    const ctx = getCtx(), rep = getRep(), k = rep.fc.kpi, info = rep.info, cfg = repCfg(), nT = ctx.nTrain, N = ctx.N;
    $('#p-unit').textContent = `Unit cost for ${ctx.d.short}: ${money(ctx.d.price)}. Lost sales cost ${money(cfg.pen)} per unit.`;
    $('#p-model').value = S.rep.model;
    const td = getToday(), L = S.rep.L, last = N - 1;
    let msg, tone;
    if (td.day === 0) { msg = `Order ${fmt(td.qty)} units now.`; tone = 'warn'; }
    else if (td.day > 0) { msg = `No order today. Order ${fmt(td.Q)} units on ${dateStr(ctx, last + td.day)}.`; tone = 'good'; }
    else { msg = 'No order needed in the next 60 days.'; tone = 'good'; }
    $('#p-rec').innerHTML = `<span class="lab">Recommendation as of ${dateStr(ctx, last)} · ${ctx.d.name}</span>
      <h2 style="margin:6px 0 8px;color:var(--${tone})">${msg}</h2>
      <p style="margin:0;color:var(--muted)">Inventory position is ${fmt(td.ip)} units (${fmt(td.onHand)} on hand, ${fmt(td.onOrder)} on order). The reorder point today is ${fmt(td.rop0)}: forecast demand over the next ${L} days plus ${fmt(rep.fc.ss)} units of safety stock. This uses the ${MODEL_NAME[S.rep.model].toLowerCase()} refit on all ${N} days.</p>`;
    $('#p-kpis').innerHTML = kpiRow(k);
    const xs = idxs(nT, N), f = rep.fc, st = rep.static0;
    const ordX = f.orders.map(o => nT + o.i), stX = [], stY = [];
    f.lostArr.forEach((v, i) => { if (v > 0) { stX.push(nT + i); stY.push(0); } });
    chart($('#ch-inv'), { h: 290, x: { min: nT, max: N - 1, ticks: dateTicks(ctx.startMs, nT, N - 1, 7) }, y: { title: 'units', min: 0 }, label: 'Simulated inventory',
      layers: [
        { type: 'line', key: 'st', name: 'On hand, static no safety stock', xs, ys: Array.from(st.onHand), color: 'var(--s2)', w: 1.2, op: .85 },
        { type: 'line', name: 'On hand, forecast-driven', xs, ys: Array.from(f.onHand), color: 'var(--s1)', w: 2 },
        { type: 'line', name: 'Reorder point', xs, ys: Array.from(f.ropArr), color: 'var(--ink)', w: 1.2, dash: '4 3' },
        { type: 'pts', name: 'Order placed', xs: ordX, ys: ordX.map(x => f.onHand[x - nT]), color: 'var(--s3)', r: 4.5 },
        { type: 'pts', name: 'Stockout day', xs: stX, ys: stY, color: 'var(--s8)', shape: 'x', r: 4 }
      ],
      tip: i => { const j = i - nT; return (j >= 0 && j < f.onHand.length) ? `<b>${dateStr(ctx, i)}</b>` + tipRows([['demand', fmt(ctx.y[i], 0)], ['on hand', fmt(f.onHand[j])], ['reorder point', fmt(f.ropArr[j])], f.lostArr[j] > 0 ? ['lost', fmt(f.lostArr[j])] : null]) : ''; } });
    const ltd = getLTD(), cv = getCV(), sig = cfg.sigma;
    $('#p-math').innerHTML = `
      <div class="eq">σ  (forecast error sd per day, cross-validated)      = ${fmt(sig, 2)}
z  = Φ⁻¹(${pct(S.rep.service, 1)})                                  = ${info.z.toFixed(3)}
safety stock  SS = z·σ·√L = ${info.z.toFixed(3)} × ${fmt(sig, 2)} × √${L}   = ${fmt(rep.fc.ss, 1)} units
reorder point ROP = forecast demand over L days + SS
EOQ  Q = √(2·D·K / h) = √(2 × ${fmt(info.D)} × ${S.rep.K} / ${fmt(info.hyr, 2)})  = ${fmt(info.Q)} units</div>
      <p class="note">Check on the safety-stock assumption: the model says lead-time demand is off by ${fmt(sig * Math.sqrt(L), 1)} units (σ√L). Over the ${ltd.n} held-out days it was actually off by ${fmt(ltd.rmse, 1)} units (RMSE, average bias ${ltd.bias >= 0 ? '+' : ''}${fmt(ltd.bias, 1)}). ${ltd.rmse > 1.25 * sig * Math.sqrt(L) ? 'The realised error is larger, so expect more stockouts than the target implies.' : 'The two agree reasonably well.'}</p>
      <p class="note">The target is a cycle service level: the chance that no stockout happens during one lead time. It is measured here as ${isFinite(k.csl) ? pct(k.csl, 0) + ' of ' + k.cycles + ' ordering cycles' : 'not available (too few cycles)'}. Few cycles fit into ${ctx.N - ctx.nTrain} days, so this figure is noisy. The Monte Carlo run below averages it out.</p>`;
    const rowsK = ['fc', 'staticSS', 'static0'];
    $('#p-cmp').innerHTML = `<thead><tr><th>Policy</th><th class="n">Reorder point rule</th><th class="n">Fill rate</th><th class="n">Lost units</th><th class="n">Avg on hand</th><th class="n">Total cost</th></tr></thead><tbody>` +
      rowsK.map(p => { const q = rep[p].kpi, rule = p === 'fc' ? 'forecast + SS' : p === 'staticSS' ? 'average × L + SS' : 'average × L'; return `<tr class="${p === 'fc' ? 'best' : ''}"><td><span class="sw" style="background:${POLICY_COL[p]}"></span>${POLICY_NAME[p]}</td><td class="n">${rule}</td><td class="n">${pct(q.fill)}</td><td class="n">${fmt(q.lost)}</td><td class="n">${fmt(q.avgInv)}</td><td class="n">${money(q.total)}</td></tr>`; }).join('') + '</tbody>';
    this.drawMC();
  }
};

/* ---------------- What-if ---------------- */
let W = null;
function resetW() { W = { model: S.rep.model, L: S.rep.L, service: S.rep.service, holdRate: S.rep.holdRate, K: S.rep.K, penFrac: S.rep.penFrac, sigmaMult: 1, shock: 1 }; }
function scen(over) {
  const ctx = getCtx(), cfg = repCfg(Object.assign({}, W, over || {}));
  return C.runPolicies(ctx, getPrep(), ctx.nTrain, cfg, shockedPath(ctx, cfg.shock));
}
TABS.whatif = {
  build() {
    resetW();
    $('#tab-whatif').innerHTML = `
      <div class="head"><span class="lab">Step 6 · What-if analysis and model comparison</span><h2>What happens if conditions change?</h2>
        <p>Move the sliders to describe a different world: a slower supplier, a demand surge, a forecast that is less accurate than the tests suggest. The scenario replays against your current policy as the baseline.</p></div>
      <div class="split">
        <div class="stack"><div class="card"><h3>Scenario</h3>
          <label class="fld">Forecast model<select id="w-model"></select></label>
          ${slider('w-L', 'Lead time (days)', 1, 28, 1, W.L)}
          ${slider('w-sl', 'Target service level', 0.8, 0.999, 0.001, W.service)}
          ${slider('w-sig', 'Forecast error vs measured', 0.5, 2.5, 0.1, W.sigmaMult)}
          ${slider('w-shock', 'Demand surprise in test period', 0.6, 1.6, 0.05, W.shock)}
          ${slider('w-K', 'Cost per order K', 5, 200, 5, W.K)}
          ${slider('w-h', 'Holding cost, % per year', 5, 60, 1, W.holdRate * 100)}
          ${slider('w-pen', 'Lost-sale cost, × unit cost', 0, 3, 0.1, W.penFrac)}
          <div class="btns"><button class="btn ghost" id="w-reset">Reset to baseline</button></div>
          <p class="note" style="margin-top:10px">The error slider scales the safety-stock sigma. The demand slider multiplies real demand in the test period, which the forecasts do not know about.</p></div></div>
        <div class="stack">
          <div class="card"><h3>Baseline against scenario</h3><div class="tw"><table class="t" id="w-cmp"></table></div></div>
          <div class="grid">
            <div class="card"><h3>Cost against service level</h3><p class="sub">Scenario settings, forecast-driven policy. The best target is where total cost bottoms out.</p><div id="ch-w1"></div></div>
            <div class="card"><h3>Promised against delivered</h3><p class="sub">Target service level on the horizontal axis. The dashed line is a perfect match.</p><div id="ch-w2"></div></div>
          </div>
          <div class="card"><h3>Which forecast model gives the cheapest policy?</h3><p class="sub">Same scenario, each model in turn. A more accurate model needs less safety stock.</p><div class="tw" style="margin-top:10px"><table class="t" id="w-lb"></table></div></div>
          <div class="card"><h3>Perishable item: the newsvendor rule</h3>
            <p class="sub">One batch per day, no carry-over. The unsold leftover is sold off at a salvage price.</p>
            <div class="grid"><div>${slider('n-p', 'Selling price, × unit cost', 1.1, 3, 0.05, 1.6)}${slider('n-v', 'Salvage value, × unit cost', 0, 0.9, 0.05, 0.3)}</div><div id="n-out"></div></div></div>
        </div>
      </div>`;
    $('#w-model').innerHTML = modelOptions(W.model);
    bindSelect('w-model', v => { W.model = v; this.update(); });
    const ch = (k, v) => { W[k] = v; this.update(); };
    this.sl = {
      L: bindRange('w-L', v => v + ' d', v => ch('L', v)), sl: bindRange('w-sl', v => (v * 100).toFixed(1) + '%', v => ch('service', v)),
      sig: bindRange('w-sig', v => '×' + v.toFixed(1), v => ch('sigmaMult', v)), shock: bindRange('w-shock', v => (v >= 1 ? '+' : '−') + Math.abs((v - 1) * 100).toFixed(0) + '%', v => ch('shock', v)),
      K: bindRange('w-K', v => '$' + v, v => ch('K', v)), h: bindRange('w-h', v => v + '%', v => ch('holdRate', v / 100)), pen: bindRange('w-pen', v => v.toFixed(1) + '×', v => ch('penFrac', v))
    };
    $('#w-reset').onclick = () => { resetW(); const s = this.sl; s.L.sync(W.L); s.sl.sync(W.service); s.sig.sync(1); s.shock.sync(1); s.K.sync(W.K); s.h.sync(W.holdRate * 100); s.pen.sync(W.penFrac); $('#w-model').value = W.model; this.update(); };
    bindRange('n-p', v => '×' + v.toFixed(2), () => this.newsvendor()); bindRange('n-v', v => '×' + v.toFixed(2), () => this.newsvendor());
  },
  update() {
    const ctx = getCtx(), base = getRep(), sc = scen(), cv = getCV();
    const row = (name, b, s, f, goodLow) => { const d = s - b, rel = b ? d / Math.abs(b) : 0; const cls = Math.abs(rel) < 0.005 ? '' : (goodLow ? d < 0 : d > 0) ? 'good' : 'bad'; return `<tr><td>${name}</td><td class="n">${f(b)}</td><td class="n">${f(s)}</td><td class="n">${cls ? `<span class="pill ${cls}">${d >= 0 ? '+' : '−'}${Math.abs(rel * 100).toFixed(0)}%</span>` : '–'}</td></tr>`; };
    const bk = base.fc.kpi, sk = sc.fc.kpi;
    $('#w-cmp').innerHTML = `<thead><tr><th>Measure (forecast-driven policy)</th><th class="n">Baseline</th><th class="n">Scenario</th><th class="n">Change</th></tr></thead><tbody>` +
      row('Safety stock (units)', base.fc.ss, sc.fc.ss, v => fmt(v, 0), true) + row('Order lot Q (units)', base.info.Q, sc.info.Q, v => fmt(v), true) +
      row('Fill rate', bk.fill, sk.fill, v => pct(v), false) + row('Lost units', bk.lost, sk.lost, v => fmt(v), true) + row('Average on hand', bk.avgInv, sk.avgInv, v => fmt(v), true) +
      row('Orders placed', bk.nOrders, sk.nOrders, v => fmt(v), true) + row('Total cost', bk.total, sk.total, v => money(v), true) + '</tbody>';
    const sv = [0.8, 0.85, 0.9, 0.93, 0.95, 0.97, 0.98, 0.99, 0.995, 0.999], res = sv.map(v => scen({ service: v }));
    const tot = res.map(r => r.fc.kpi.total), hi = res.map(r => r.fc.kpi.holdCost + r.fc.kpi.orderCost), so = res.map(r => r.fc.kpi.stockCost);
    const bi = tot.indexOf(Math.min(...tot));
    const xt = sv.map((v, i) => ({ v: i, label: (v * 100).toFixed(v >= 0.99 ? 1 : 0) }));
    chart($('#ch-w1'), { h: 250, x: { min: -0.3, max: 9.3, ticks: xt.filter((_, i) => i % 2 === 0) }, y: { title: 'cost over test period', fmt: v => '$' + fmtK(v), min: 0 }, label: 'Cost against service level',
      layers: [{ type: 'line', name: 'Holding + ordering', xs: arr(i => i, 10), ys: hi, color: 'var(--s1)', w: 1.8 }, { type: 'line', name: 'Stockout', xs: arr(i => i, 10), ys: so, color: 'var(--s2)', w: 1.8 },
        { type: 'line', name: 'Total', xs: arr(i => i, 10), ys: tot, color: 'var(--ink)', w: 2.4 }, { type: 'pts', name: 'Lowest total', xs: [bi], ys: [tot[bi]], color: 'var(--s3)', r: 5 }],
      tip: i => sv[i] ? `<b>target ${(sv[i] * 100).toFixed(1)}%</b>` + tipRows([['total', money(tot[i])], ['holding+order', money(hi[i])], ['stockout', money(so[i])]]) : '' });
    const fill = res.map(r => r.fc.kpi.fill), csl = res.map(r => r.fc.kpi.csl);
    chart($('#ch-w2'), { h: 250, x: { min: -0.3, max: 9.3, ticks: xt.filter((_, i) => i % 2 === 0) }, y: { min: 0.5, max: 1.02, zero: false, fmt: v => (v * 100).toFixed(0) + '%', ticks: [0.5, 0.6, 0.7, 0.8, 0.9, 1] }, label: 'Delivered against target',
      layers: [{ type: 'line', name: 'Target', xs: arr(i => i, 10), ys: sv, color: 'var(--muted)', w: 1.2, dash: '4 3' }, { type: 'line', name: 'Fill rate', xs: arr(i => i, 10), ys: fill, color: 'var(--s1)', w: 2 },
        { type: 'line', name: 'Cycle service level', xs: arr(i => i, 10), ys: csl, color: 'var(--s2)', w: 1.6 }],
      tip: i => sv[i] ? `<b>target ${(sv[i] * 100).toFixed(1)}%</b>` + tipRows([['fill rate', pct(fill[i])], ['cycle service', isFinite(csl[i]) ? pct(csl[i], 0) : '–']]) : '' });
    const lb = C.MODELS.map(m => { const r = scen({ model: m.key }); return { k: m.key, r, sig: cv.res[m.key].sigma * W.sigmaMult }; }).sort((a, b) => a.r.fc.kpi.total - b.r.fc.kpi.total);
    const mx = Math.max(...lb.map(x => x.r.fc.kpi.total));
    $('#w-lb').innerHTML = `<thead><tr><th>Model</th><th class="n">σ per day</th><th class="n">Safety stock</th><th class="n">Fill rate</th><th class="n">Total cost</th><th style="width:22%"></th></tr></thead><tbody>` +
      lb.map((x, i) => `<tr class="${i === 0 ? 'best' : ''}"><td>${swatch(x.k)}${MODEL_NAME[x.k]}</td><td class="n">${fmt(x.sig, 1)}</td><td class="n">${fmt(x.r.fc.ss)}</td><td class="n">${pct(x.r.fc.kpi.fill)}</td><td class="n">${money(x.r.fc.kpi.total)}</td><td><div style="height:8px;border-radius:4px;background:${MODEL_COL[x.k]};width:${(x.r.fc.kpi.total / mx * 100).toFixed(0)}%"></div></td></tr>`).join('') + '</tbody>';
    this.newsvendor();
  },
  newsvendor() {
    const ctx = getCtx(), td = getToday(), cv = getCV(), c = ctx.d.price, pm = Number($('#n-p').value), vm = Number($('#n-v').value);
    const Cu = c * (pm - 1), Co = c * (1 - vm), cr = Cu / (Cu + Co), z = C.normInv(cr), mu = td.fp[0], sg = cv.res[W.model].sigma;
    const q = Math.max(0, mu + z * sg);
    $('#n-out').innerHTML = `<div class="eq">underage  Cu = p − c = ${money(Cu)}
overage   Co = c − v = ${money(Co)}
critical ratio  Cu/(Cu+Co) = ${cr.toFixed(3)}
z = Φ⁻¹(${cr.toFixed(3)}) = ${z.toFixed(2)}
Q* = μ + zσ = ${fmt(mu, 1)} + ${z.toFixed(2)} × ${fmt(sg, 1)}</div>
      <div class="kpi good"><span class="lab">Batch for tomorrow</span><b>${fmt(q)} units</b><small>${cr > 0.5 ? 'above' : 'below'} the forecast of ${fmt(mu, 0)} because ${cr > 0.5 ? 'a stockout costs more than a leftover' : 'a leftover costs more than a stockout'}</small></div>`;
  }
};
