const C = require('../src/core.js');
let fails = 0;
const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };
const near = (a, b, t) => Math.abs(a - b) <= t;

// normal quantiles
ok(near(C.normInv(0.975), 1.959964, 1e-5), 'normInv(0.975) = 1.95996 got ' + C.normInv(0.975));
ok(near(C.normInv(0.95), 1.644854, 1e-5), 'normInv(0.95) = 1.64485 got ' + C.normInv(0.95));
ok(near(C.normInv(0.999), 3.090232, 1e-4), 'normInv(0.999) = 3.0902 got ' + C.normInv(0.999));
ok(near(C.normCdf(1.96), 0.9750021, 1e-6), 'normCdf(1.96) got ' + C.normCdf(1.96));
ok(near(C.eoq(18250, 40, 1), Math.sqrt(2 * 18250 * 40), 1e-9), 'EOQ formula');

function mkCtx(prod) {
  const d = C.generate(prod, 730, 42);
  const cl = C.cleanSeries(d.raw, { thr: 4, outlier: 'median', missing: 'wmedian' }, d.promo);
  return { d, cl, ctx: { y: cl.y, N: d.N, total: d.total, startMs: d.startMs, promo: d.promo, hasPromo: true,
    regCfg: { trend: true, weekday: true, K: 3, promo: true, lambda: 0.01, window: 0 },
    hw: { alpha: 0.2, beta: 0.01, gamma: 0.1, phi: 0.98 } } };
}

for (const prod of ['water', 'notebook', 'gloves']) {
  console.log('\n=== ' + prod + ' ===');
  const { d, cl, ctx } = mkCtx(prod);
  const inj = d.injected;
  const hitMiss = inj.missing.filter(i => cl.flags[i] === 1).length;
  const hitOut = inj.outlier.filter(i => cl.flags[i] === 2).length;
  const falseOut = Array.from(cl.flags).filter((f, i) => f === 2 && !inj.outlier.includes(i)).length;
  console.log(`injected missing ${inj.missing.length} found ${hitMiss}; injected outliers ${inj.outlier.length} found ${hitOut}; false positives ${falseOut}`);
  ok(hitMiss === inj.missing.length, 'all missing found');
  ok(hitOut >= 0.7 * inj.outlier.length, 'most injected outliers found');
  // cleaned series closer to underlying observations than raw?
  let eRaw = 0, eClean = 0, c = 0;
  for (let i = 0; i < d.N; i++) { if (isFinite(d.raw[i])) { eRaw += Math.abs(d.raw[i] - d.obs[i]); } else eRaw += d.obs[i]; eClean += Math.abs(cl.y[i] - d.obs[i]); }
  ok(eClean < eRaw, `cleaning reduces abs error vs truth (${eRaw.toFixed(0)} -> ${eClean.toFixed(0)})`);

  const nTrain = d.N - 90;
  // GD vs normal equation
  const fit = C.fitRegression(ctx, nTrain, ctx.regCfg);
  const A = C.gramMatrix(fit.X, fit.n, fit.p, fit.lambda);
  const lam = C.lambdaMax(A, fit.p);
  const lr = 1.0 / lam;
  const gd = C.ridgeGD(fit.X, fit.yv, fit.n, fit.p, fit.lambda, lr, 3000);
  const wG = gd.W.slice(3000 * fit.p, 3001 * fit.p);
  let maxd = 0; for (let j = 0; j < fit.p; j++) maxd = Math.max(maxd, Math.abs(wG[j] - fit.w[j]));
  console.log(`lambda_max=${lam.toFixed(3)} lr=${lr.toFixed(3)} max|wGD-wNE|=${maxd.toExponential(2)} diverged=${gd.diverged}`);
  ok(maxd < 1e-3, 'GD converges to the normal-equation solution');
  const Jne = C.ridgeLoss(fit.X, fit.yv, fit.n, fit.p, fit.w, fit.lambda);
  ok(gd.loss[3000] - Jne < 1e-4 && gd.loss[3000] >= Jne - 1e-9, `GD loss ${gd.loss[3000].toFixed(5)} ~ J* ${Jne.toFixed(5)}`);
  // gradient at NE solution ~ 0
  const bad = C.ridgeGD(fit.X, fit.yv, fit.n, fit.p, fit.lambda, 3.0 / lam, 50);
  ok(bad.diverged, 'lr = 3/lambda_max diverges (stability limit 2/lambda_max)');

  // holdout evaluation
  const prep = C.prepareOrigin(ctx, nTrain, {});
  const ev = C.evaluateHoldout(ctx, nTrain, prep);
  const rows = C.MODELS.map(m => [m.key, ev.out[m.key].m.rmse.toFixed(2), ev.out[m.key].m.mae.toFixed(2), ev.out[m.key].m.smape.toFixed(1), ev.out[m.key].m.mase.toFixed(2)]);
  console.table(rows);
  ok(ev.out.reg.m.rmse < ev.out.naive.m.rmse, 'regression beats naive on holdout');
  // truth RMSE of regression
  let se = 0; for (let i = nTrain; i < d.N; i++) se += (ev.out.reg.fc[i - nTrain] - d.mu[i]) ** 2;
  console.log('reg RMSE vs true mean', Math.sqrt(se / 90).toFixed(2));

  // CV
  const t0 = Date.now();
  const cv = C.rollingOrigin(ctx, nTrain, 6, 14, 14);
  console.log('CV time ms', Date.now() - t0, 'sigma:', C.MODELS.map(m => m.key + '=' + cv.res[m.key].sigma.toFixed(1)).join(' '));
  ok(cv.res.reg.sigma < cv.res.naive.sigma, 'CV sigma regression < naive');

  // policies
  const cfg = { model: 'blend', L: 7, service: 0.95, price: d.price, holdRate: 0.25, K: 25, pen: d.price * 0.6, sigma: cv.res.blend.sigma };
  const t1 = Date.now();
  const pol = C.runPolicies(ctx, prep, nTrain, cfg, ctx.y);
  console.log('policy sim ms', Date.now() - t1, 'Q', pol.info.Q, 'z', pol.info.z.toFixed(3));
  console.table(['fc', 'static0', 'staticSS'].map(k => Object.assign({ policy: k }, Object.fromEntries(Object.entries(pol[k].kpi).map(([a, b]) => [a, +b.toFixed(3)])))));
  ok(pol.fc.kpi.fill > pol.static0.kpi.fill - 0.001, 'forecast policy fill >= static no-SS fill');
  // conservation: demand = sold + lost; inventory never negative
  ok(Array.from(pol.fc.onHand).every(v => v >= -1e-9), 'inventory never negative');
  // MC
  const t2 = Date.now();
  const refMu = d.mu;
  const mc = C.monteCarlo(ctx, prep, nTrain, cfg, refMu, 100, 3);
  console.log('MC ms', Date.now() - t2, ['fc', 'static0', 'staticSS'].map(k => k + ' fill ' + C.mean(mc[k].map(x => x.fill)).toFixed(3) + ' cost ' + C.mean(mc[k].map(x => x.total)).toFixed(0)).join(' | '));
}

// export a dataset for an sklearn cross-check
const { d, ctx } = mkCtx('water');
const fit = C.fitRegression(ctx, 640, ctx.regCfg);
require('fs').writeFileSync(__dirname + '/.xcheck.json', JSON.stringify({ X: Array.from(fit.X), y: Array.from(fit.yv), n: fit.n, p: fit.p, w: Array.from(fit.w), lambda: fit.lambda }));
console.log('\n' + (fails ? fails + ' FAILURES' : 'ALL PASSED'));
