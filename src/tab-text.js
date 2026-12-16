/* ============================================================
   Math tab (derivations with live numbers) and Viva tab (questions, model card, verification)
   ============================================================ */
TABS.math = {
  build() {
    $('#tab-math').innerHTML = `
      <div class="head"><span class="lab">Mathematical foundations and concepts</span><h2>The mathematics behind each step</h2>
        <p>Every formula the site uses, with the derivation in brief and the current numbers from your settings in the blue strip beneath it.</p></div>
      <div class="grid g3">
        <div class="card"><h4>Supervised learning</h4><p class="sub">Each day has features (weekday, date, promotion) and a label (units sold). The model learns a rule from features to label by minimizing error on past days.</p></div>
        <div class="card"><h4>Time order matters</h4><p class="sub">Days are not interchangeable. Validation must train on the past and test on the future, or the score looks better than reality.</p></div>
        <div class="card"><h4>Bias and variance</h4><p class="sub">A model too simple misses real patterns (bias). One too flexible memorizes noise (variance). Ridge penalty λ and the Fourier order K move along this trade-off.</p></div>
        <div class="card"><h4>Baselines</h4><p class="sub">An accuracy number means little alone. Naive and seasonal naive rules show how much a model actually adds.</p></div>
        <div class="card"><h4>Forecast versus decision</h4><p class="sub">A forecast is a number. An order is a decision under uncertainty. The size of the forecast error is what links them.</p></div>
      </div>
      <div class="card"><h3>1. Ridge regression</h3>
        <p>Predict demand on day t from a feature vector x(t) containing a constant 1, a trend, weekday indicators, sin and cos of 2πkt/365.25 for k = 1…K, and a promotion flag. Standardize each feature, then fit weights w by minimizing the penalized mean squared error.</p>
        <div class="eq">ŷ(t) = x(t)ᵀ w
J(w) = (1/2n) Σₜ (x(t)ᵀw − y(t))²  +  (λ/2) Σⱼ≥₁ wⱼ²          [intercept w₀ is not penalized]
     = (1/2n) ‖Xw − y‖²  +  (λ/2) ‖w₁:‖²</div>
        <p><b>Gradient.</b> Differentiate each squared term: ∂/∂w ½(xᵀw − y)² = (xᵀw − y)·x. Average over the n days and add the derivative of the penalty:</p>
        <div class="eq">∇J(w) = (1/n) Xᵀ(Xw − y) + λ·w̃            [w̃ is w with the first entry set to 0]
gradient descent:   w ← w − η ∇J(w),    starting from w = 0
normal equation:    ∇J = 0   ⇒   (XᵀX/n + λ I₀) w = Xᵀy/n</div>
        <p><b>Convergence.</b> J is quadratic with constant Hessian A = XᵀX/n + λI₀. If e = w − w*, one step gives e ← (I − ηA)e. Each eigen-direction shrinks by |1 − ηλᵢ|, so the iteration converges exactly when 0 &lt; η &lt; 2/λmax(A). The slowest direction contracts by 1 − ηλmin, so many iterations are needed when the condition number λmax/λmin is large.</p>
        <div class="live"><span class="lab">Live</span><div id="m-live1"></div></div>
      </div>
      <div class="card"><h3>2. Holt-Winters exponential smoothing</h3>
        <p>Three states updated each day: level ℓ, trend b and seven weekly offsets s. Each is a weighted average of new evidence and the old state. Choose α, β, γ to minimize the sum of squared one-step forecast errors.</p>
        <div class="eq">ℓ(t) = α(y(t) − s(t−7)) + (1−α)(ℓ(t−1) + φ b(t−1))
b(t) = β(ℓ(t) − ℓ(t−1)) + (1−β) φ b(t−1)
s(t) = γ(y(t) − ℓ(t−1) − φ b(t−1)) + (1−γ) s(t−7)
ŷ(t+h) = ℓ(t) + (φ + φ² + … + φʰ) b(t) + s(t+h−7⌈h/7⌉)
minimize  SSE(α,β,γ) = Σₜ (y(t) − ŷ(t | t−1))²</div>
        <p>Unrolling the level equation shows that a day k steps back carries weight α(1−α)ᵏ, an exponentially fading memory. Damping φ &lt; 1 makes the trend contribution converge to b·φ/(1−φ) instead of growing without limit.</p>
        <div class="live"><span class="lab">Live</span><div id="m-live2"></div></div>
      </div>
      <div class="card"><h3>3. Accuracy measures</h3>
        <div class="eq">eₜ = ŷₜ − yₜ
MAE   = (1/n) Σ |eₜ|                      RMSE = √( (1/n) Σ eₜ² )
bias  = (1/n) Σ eₜ                         sMAPE = (100/n) Σ 2|eₜ| / (|yₜ| + |ŷₜ|)
MASE  = MAE / [ (1/(T−7)) Σₜ |yₜ − yₜ₋₇| ]        [denominator: in-sample seasonal naive error]</div>
        <p>RMSE punishes large misses and has the units of demand, which is what safety stock needs. MAE is easier to read. MASE compares with the seasonal naive rule and survives zero-demand days where percentage errors break down.</p>
        <div class="live"><span class="lab">Live</span><div id="m-live3"></div></div>
      </div>
      <div class="card"><h3>4. Prediction intervals and rolling-origin validation</h3>
        <p>If forecast errors are roughly normal with standard deviation σ, then P(|e| ≤ 1.96σ) ≈ 95%, which gives the interval ŷ ± 1.96σ. Estimating σ from training residuals is optimistic because the model has seen those days. Rolling-origin cross-validation estimates it honestly: for each origin o, fit on days up to o, forecast days o+1…o+14, record the errors, then move o forward. The pooled root mean square error becomes σ.</p>
        <div class="live"><span class="lab">Live</span><div id="m-live4"></div></div>
      </div>
      <div class="card"><h3>5. From forecast to order</h3>
        <p>Over a lead time of L days, demand is D<sub>L</sub> = d(t+1) + … + d(t+L). The forecast gives the mean μ<sub>L</sub>. If daily errors are independent with variance σ², the errors add up and the error of D<sub>L</sub> has variance Lσ², so its standard deviation is σ√L.</p>
        <div class="eq">want  P(D_L ≤ ROP) = α            [cycle service level α]
ROP = μ_L + z_α σ √L,    z_α = Φ⁻¹(α)
safety stock  SS = z_α σ √L</div>
        <p><b>Economic order quantity.</b> With annual demand D, order cost K and holding cost h per unit per year, the cost of lots of size Q is a trade-off between ordering often and holding stock:</p>
        <div class="eq">TC(Q) = (D/Q)·K + (Q/2)·h
TC′(Q) = −DK/Q² + h/2 = 0    ⇒    Q* = √(2DK/h)</div>
        <p><b>Newsvendor.</b> For a one-shot batch with underage cost Cᵤ (margin lost per unit short) and overage cost Cₒ (loss per unit left over), expected cost is minimal where the marginal batch is break-even: P(D ≤ Q*) = Cᵤ/(Cᵤ + Cₒ), so Q* = μ + zσ with z = Φ⁻¹(Cᵤ/(Cᵤ+Cₒ)).</p>
        <div class="live"><span class="lab">Live</span><div id="m-live5"></div></div>
        <p class="note warn">Assumptions to defend: daily errors are independent (in practice they are positively correlated, which makes σ√L too small), errors are normal, lead time is fixed, unmet demand is lost.</p>
      </div>`;
  },
  update() {
    const ctx = getCtx(), prep = getPrep(), fit = prep.reg, g = getGD(), cv = getCV(), ev = getEval(), rep = getRep(), P = S.hw, hw = prep.hw;
    $('#m-live1').innerHTML = `n = ${fit.n} training days, p = ${fit.p} weights (${fit.names.join(', ')}). λ = ${S.reg.lambda.toPrecision(2)}. λmax(A) = ${g.lmax.toFixed(3)}, so η must stay below ${(2 / g.lmax).toFixed(3)}; you use ${g.lr.toFixed(3)}. Closed-form minimum J* = ${fmt(g.Jstar, 3)}. After ${g.iters} steps J = ${fmt(g.gd.loss[g.iters], 3)}.`;
    $('#m-live2').innerHTML = `α = ${P.alpha.toFixed(2)} gives weight ${(P.alpha).toFixed(2)}, ${(P.alpha * (1 - P.alpha)).toFixed(2)}, ${(P.alpha * (1 - P.alpha) ** 2).toFixed(2)} to the last three days. Trend damping φ = ${P.phi.toFixed(2)} caps the long-run trend contribution at ${fmt(hw.st.b * P.phi / (1 - Math.min(P.phi, 0.9999)), 1)} units. Training one-step RMSE ${fmt(Math.sqrt(hw.sse / hw.cnt), 2)}.`;
    const sc = ev.scale; const m = ev.out[S.ev.model].m;
    $('#m-live3').innerHTML = `Seasonal naive in-sample MAE (the MASE denominator) = ${fmt(sc, 2)}. For ${MODEL_NAME[S.ev.model]} on the held-out days: MAE ${fmt(m.mae, 2)} → MASE = ${fmt(m.mae, 2)} / ${fmt(sc, 2)} = ${fmt(m.mase, 2)}.`;
    const sg = cv.res[S.ev.model].sigma;
    $('#m-live4').innerHTML = `${MODEL_NAME[S.ev.model]}: pooled cross-validation σ = ${fmt(sg, 2)} units per day, so a 95% interval is the forecast ± ${fmt(1.96 * sg, 1)} units.`;
    const info = rep.info, L = S.rep.L;
    $('#m-live5').innerHTML = `z(${pct(S.rep.service, 1)}) = ${info.z.toFixed(3)}. SS = ${info.z.toFixed(3)} × ${fmt(repCfg().sigma, 2)} × √${L} = ${fmt(rep.fc.ss, 1)} units. EOQ: D = ${fmt(info.D)} units per year, K = $${S.rep.K}, h = ${fmt(info.hyr, 2)} per unit-year, so Q* = ${fmt(info.Q)} units. Doubling σ doubles SS. Quadrupling L doubles it.`;
  }
};

const QA = [
  ['Concepts', [
    ['What is the learning problem, in one sentence?', 'Learn a function from calendar features of a day to the units sold that day, using past days, then use its forecasts and their error spread to decide order sizes.'],
    ['Why is this supervised learning?', 'Every training day comes with the correct answer, the units actually sold. The model is adjusted to reduce the gap between its prediction and that label.']]],
  ['Mathematics', [
    ['Derive the gradient of the ridge loss.', 'J(w) = (1/2n)‖Xw − y‖² + (λ/2)‖w₁:‖². The first term has gradient (1/n)Xᵀ(Xw − y) because d/dw ½(xᵀw − y)² = (xᵀw − y)x. The penalty has gradient λw with the intercept entry set to zero. Setting the sum to zero gives the normal equation.'],
    ['When does gradient descent converge, and how did you pick the learning rate?', 'The error obeys e ← (I − ηA)e with A the Hessian, so it converges when 0 < η < 2/λmax(A). The lab computes λmax by power iteration and shows the limit. Setting η = 1/λmax is a safe choice, and larger values up to the limit converge faster but oscillate.'],
    ['Why standardize the features and leave the intercept unpenalized?', 'Standardizing puts every weight on the same scale, so one λ treats them fairly and gradient descent is well conditioned. The intercept only sets the average level, so shrinking it toward zero would bias every forecast.'],
    ['Why is the safety stock proportional to √L?', 'Errors on consecutive days add. If they are independent, variances add, so the variance over L days is Lσ² and the standard deviation is σ√L.']]],
  ['Data', [
    ['How do you detect outliers, and why not use the standard deviation?', 'Each day is compared with the median of the same weekday over the three weeks either side, scaled by the median absolute deviation. The mean and standard deviation are themselves pulled by the spikes you are trying to find, while the median and MAD barely move.'],
    ['What goes wrong if missing days are filled with zero?', 'The model learns that demand sometimes collapses for no reason, which lowers forecasts and raises error spread. The cleaning panel lets you switch to zero-fill and watch the held-out error rise.'],
    ['Does your data show real demand?', 'Sales are not demand when the shelf is empty, because lost sales are never recorded. This data is synthetic with a known truth. With real data you would flag stockout days and treat them as censored.']]],
  ['Implementation', [
    ['How do you know your code is correct?', 'Gradient descent reaches the normal-equation weights to within 1e-13. The same ridge problem solved by scikit-learn gives the same weights to 1e-13. The inverse normal CDF matches known quantiles (1.959964 at 97.5%). See the verification list below.'],
    ['What does the damping parameter φ do?', 'It shrinks the trend by a factor φ each step ahead. With φ below 1 a forecast stops climbing or falling forever and settles toward a level, which suits retail demand over weeks.']]],
  ['Evaluation', [
    ['Why a time-based split and rolling-origin validation instead of random folds?', 'Random folds put tomorrow in the training set and yesterday in the test set. The model then interpolates instead of forecasting, and the score is too good. Rolling origins always train on the past and test on the future.'],
    ['Why report MASE as well as RMSE?', 'RMSE depends on the product’s scale, so it cannot be compared across products. MASE divides by the error of the seasonal naive rule, so it is scale free and stays defined when demand is zero. Below 1 means better than that rule.'],
    ['How can you tell whether a model overfits?', 'Training error keeps falling as flexibility grows while held-out error turns upward. The bias and variance chart in the regression lab shows this as K increases, and a short training window makes it worse.'],
    ['Why might your 95% interval cover less than 95%?', 'Errors are not exactly normal, their size grows with demand, and σ is estimated from few folds. Long horizons also have larger errors than short ones. The coverage table reports the shortfall rather than hiding it.']]],
  ['Decisions', [
    ['What happens to safety stock if the forecast gets twice as noisy?', 'It doubles, because SS = zσ√L is linear in σ. The what-if tab has an error slider, and the model leaderboard shows that a more accurate model carries less stock for the same service.'],
    ['Why does the delivered service level differ from the target?', 'The target is a cycle service level, the chance of no stockout in one lead time, built on normal and independent errors. Fill rate is a different measure, the share of units delivered. With only a handful of cycles in the test window the observed value is also noisy, which is why the Monte Carlo run exists.'],
    ['What would you improve next?', 'Fit the seasonality on a log scale since it is multiplicative, use quantile regression to forecast the needed percentile directly, model errors that are correlated across days, include random lead times, and treat stockout days as censored demand.']]],
  ['Questions in the official instructions', [
    ['Why did you select this algorithm?', 'Ridge regression suits demand that has a trend plus weekly and yearly cycles, because all of those are linear in calendar features. Its loss is convex, so gradient descent reaches the single global minimum, and the weights can be read off. Holt-Winters and three simple rules are the competitors it has to beat.'],
    ['What objective does it optimize?', 'Ridge minimizes J(w) = (1/2n)‖Xw − y‖² + (λ/2)‖w‖², the mean squared error plus a penalty on weight size. Holt-Winters picks α, β, γ to minimize the sum of squared one-day-ahead errors. The order rule minimizes expected cost through the service-level and EOQ formulas.'],
    ['What happens if this parameter changes?', 'Learning rate: convergence below 2/λmax, divergence above. λ: larger values shrink weights, trading variance for bias. K and window: more flexibility lowers training error and can raise held-out error. α: large values chase recent days, small values stay smooth. Lead time and σ: safety stock grows with √L and linearly with σ.'],
    ['How is the evaluation metric calculated?', 'Take the held-out forecast errors e = forecast − actual. RMSE is √mean(e²). MASE is mean|e| divided by the average absolute gap between each training day and the same weekday one week earlier. The Math tab shows both with your current numbers.'],
    ['Can you identify overfitting or a failure case?', 'Overfitting: raise K to 12 and shorten the training window. Training error falls and held-out error rises. Failure cases: Holt-Winters misses the yearly season on long forecasts, the winter gloves series is lumpy and hard to forecast, and a demand surge that no model has seen leaves the static regression behind.'],
    ['How is the 3D plot related to the data?', 'This site has no 3D view yet. When you add one, such as the loss surface over two weights, be ready to say what each axis is and which model each point represents.'],
    ['Which parts are your own, and how did you verify AI-generated code?', 'Write your own contributions here. Verification you can describe: the gradient was derived by hand and checked against scikit-learn to 1e-13, the Python examples were run and their output compared with the site, and parameters were changed to confirm the behaviour matches theory.'],
    ['What real-world value does your artifact create?', 'It tells a planner what to order and when, with a stated service level and a cost. In the simulation the forecast-driven policy loses fewer sales and costs less than fixed reorder rules. That result is for synthetic data and would need real sales to confirm.']]],
  ['Originality', [
    ['What is original here?', 'The cross-validated forecast error feeds the safety stock directly, so changing the model changes the order rule. A Monte Carlo test then compares the policy against fixed reorder rules over 200 simulated futures, with the effect of the forecast separated from the effect of simply holding more stock.']]]
];

TABS.viva = {
  build() {
    $('#tab-viva').innerHTML = `
      <div class="head"><span class="lab">Documentation, presentation and viva</span><h2>Notes for the viva</h2>
        <p>Short answers to the questions an examiner is likely to ask. Rewrite each in your own words and be ready to show the matching chart.</p></div>
      <div class="card"><h3>Model card</h3><div class="tw"><table class="t" id="v-card"></table></div></div>
      <div class="card"><h3>Questions and answers</h3>
        ${QA.map(sec => `<h4 class="lab" style="margin:16px 0 4px">${sec[0]}</h4>` + sec[1].map(q => `<details><summary>${q[0]}</summary><div class="ans"><p>${q[1]}</p></div></details>`).join('')).join('')}
      </div>
      <div class="grid">
        <div class="card"><h3>Verification performed</h3>
          <div class="tw"><table class="t"><tbody>
            <tr><td class="wrapc">Gradient descent against normal equation, all three products</td><td class="n wrapc">max weight gap below 3e-13</td></tr>
            <tr><td class="wrapc">Same ridge problem in scikit-learn Ridge</td><td class="n wrapc">max weight gap 9e-14</td></tr>
            <tr><td class="wrapc">Inverse normal CDF at 90, 95, 97.5, 99.9%</td><td class="n wrapc">matches published quantiles to 1e-5</td></tr>
            <tr><td class="wrapc">Learning rate above 2/λmax</td><td class="n wrapc">diverges, as theory predicts</td></tr>
            <tr><td class="wrapc">Cleaner against injected spikes and gaps</td><td class="n wrapc">all gaps and most spikes found</td></tr>
            <tr><td class="wrapc">Inventory never negative, units conserved</td><td class="n wrapc">holds in every simulation</td></tr>
          </tbody></table></div>
        </div>
        <div class="card"><h3>Limits of this work</h3>
          <p>The data is synthetic. The cleaning window is centred, so it mildly mixes training and test days. Holt-Winters sees only the weekly cycle. Safety stock assumes independent normal errors. Lost sales are never backlogged. Prices, costs and lead times are example values.</p>
          <p>Using AI tools is allowed. Read every formula, change the data and settings, and be ready to explain any line of the code shown in the regression lab.</p>
        </div>
      </div>`;
  },
  update() {
    const ctx = getCtx(), ev = getEval(), d = ctx.d, rows = [
      ['Purpose', 'Forecast daily demand for one product and set a reorder point and order quantity.'],
      ['Data', `${d.name}. ${ctx.N} daily rows from ${dateStr(ctx, 0)} to ${dateStr(ctx, ctx.N - 1)}. ${d.synthetic ? 'Synthetic, generated with a known demand curve.' : 'Uploaded by the user.'}`],
      ['Cleaning', `${ctx.cl.nOut} outliers and ${ctx.cl.nMiss} missing days repaired (threshold ${S.clean.thr}, ${S.clean.outlier} / ${S.clean.missing}).`],
      ['Split', `Train ${dateStr(ctx, 0)} to ${dateStr(ctx, ctx.nTrain - 1)}. Test ${dateStr(ctx, ctx.nTrain)} to ${dateStr(ctx, ctx.N - 1)} (${ev.H} days).`],
      ['Models', 'Naive, seasonal naive, 7-day average, Holt-Winters (damped, weekly), ridge regression, and an equal blend of the last two.'],
      ['Main metrics', 'RMSE, MAE, sMAPE, MASE, bias, interval coverage, rolling-origin cross-validation.'],
      ['Decision layer', `(s, Q) policy: reorder point = forecast over lead time + z·σ·√L. Lot size from EOQ. Lead time ${S.rep.L} days, service target ${pct(S.rep.service, 1)}.`]
    ];
    $('#v-card').innerHTML = '<tbody>' + rows.map(r => `<tr><th>${r[0]}</th><td class="wrapc">${r[1]}</td></tr>`).join('') + '</tbody>';
  }
};
