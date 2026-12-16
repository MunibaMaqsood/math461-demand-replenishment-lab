const PYEX = [
 {
  "title": "Load and inspect",
  "desc": "Read the daily sales file, make the calendar regular and count gaps.",
  "code": "import numpy as np\nimport pandas as pd\n\ndf = pd.read_csv(\"water_sales.csv\", parse_dates=[\"date\"], index_col=\"date\").asfreq(\"D\")\ny = df[\"units\"]\nprint(len(y), \"days from\", y.index.min().date(), \"to\", y.index.max().date())\nprint(\"missing days:\", int(y.isna().sum()))\nprint(y.describe().round(1))",
  "out": "730 days from 2024-12-16 to 2026-12-15\nmissing days: 10\ncount    720.0\nmean     143.7\nstd       59.1\nmin       57.0\n25%      109.0\n50%      136.0\n75%      165.0\nmax      697.0\nName: units, dtype: float64"
 },
 {
  "title": "Clean outliers and gaps",
  "desc": "Compare each day with the median of the same weekday three weeks either side, scaled by the MAD.",
  "code": "def local_stats(s, i, weeks=3):\n    vals = [s.iloc[i + 7 * k] for k in range(-weeks, weeks + 1)\n            if k != 0 and 0 <= i + 7 * k < len(s) and not np.isnan(s.iloc[i + 7 * k])]\n    med = np.median(vals)\n    mad = np.median(np.abs(np.array(vals) - med))\n    return med, max(1.4826 * mad, 0.08 * med, 1.0)\n\ndef clean(s, thr=4.0):\n    out, flag = s.copy(), pd.Series(\"\", index=s.index)\n    for i in range(len(s)):\n        med, scale = local_stats(s, i)\n        if np.isnan(s.iloc[i]):\n            out.iloc[i], flag.iloc[i] = med, \"missing\"\n        elif abs(s.iloc[i] - med) / scale > thr:\n            out.iloc[i], flag.iloc[i] = med, \"outlier\"\n    return out, flag\n\ny_clean, flag = clean(y)\nprint(flag.value_counts())",
  "out": "696\noutlier     24\nmissing     10\nName: count, dtype: int64"
 },
 {
  "title": "Feature engineering",
  "desc": "Trend, weekday dummies and yearly sine and cosine waves.",
  "code": "def make_features(index, K=3):\n    t = np.arange(len(index))\n    X = pd.DataFrame({\"trend\": t}, index=index)\n    for d, name in enumerate([\"Mon\", \"Tue\", \"Wed\", \"Thu\", \"Fri\", \"Sat\"]):   # Sunday is the baseline\n        X[name] = (index.dayofweek == d).astype(float)\n    for k in range(1, K + 1):\n        X[f\"sin{k}\"] = np.sin(2 * np.pi * k * t / 365.25)\n        X[f\"cos{k}\"] = np.cos(2 * np.pi * k * t / 365.25)\n    return X\n\nH = 90                                           # days held out at the end\nX = make_features(y_clean.index)\nX_train, X_test = X.iloc[:-H], X.iloc[-H:]\ny_train, y_test = y_clean.iloc[:-H], y_clean.iloc[-H:]\nprint(X_train.shape, X_test.shape)",
  "out": "(640, 13) (90, 13)"
 },
 {
  "title": "Ridge regression with scikit-learn",
  "desc": "Standardize, fit, forecast the held-out days. Our penalty lambda equals alpha / n.",
  "code": "from sklearn.linear_model import Ridge\nfrom sklearn.preprocessing import StandardScaler\n\nlam = 0.01\nscaler = StandardScaler().fit(X_train)\nmodel = Ridge(alpha=len(X_train) * lam).fit(scaler.transform(X_train), y_train)\npred = np.maximum(0, model.predict(scaler.transform(X_test)))\nprint(\"intercept\", round(model.intercept_, 3))\nprint(dict(zip(X_train.columns, model.coef_.round(3))))",
  "out": "intercept 136.794\n{'trend': 8.339, 'Mon': -6.907, 'Tue': -7.738, 'Wed': -4.527, 'Thu': -1.846, 'Fri': 5.114, 'Sat': 4.311, 'sin1': -12.015, 'cos1': -22.638, 'sin2': 0.107, 'cos2': -0.742, 'sin3': 0.048, 'cos3': -0.633}"
 },
 {
  "title": "Gradient descent from scratch",
  "desc": "Minimize J(w) = 1/2n |Xw - y|^2 + lambda/2 |w|^2 and compare with scikit-learn.",
  "code": "def ridge_gd(X, y, lam, lr, iters):\n    n, p = X.shape\n    Xb = np.c_[np.ones(n), X]\n    w, pen = np.zeros(p + 1), np.r_[0.0, np.ones(p)]       # the intercept is not penalized\n    for _ in range(iters):\n        grad = Xb.T @ (Xb @ w - y) / n + lam * pen * w\n        w -= lr * grad\n    return w\n\nXs = scaler.transform(X_train)\nXb = np.c_[np.ones(len(Xs)), Xs]\nA = Xb.T @ Xb / len(Xs) + lam * np.diag(np.r_[0.0, np.ones(Xs.shape[1])])\nlam_max = np.linalg.eigvalsh(A).max()                      # step size must stay below 2 / lam_max\nw = ridge_gd(Xs, y_train.values, lam, lr=1 / lam_max, iters=4000)\nprint(\"largest eigenvalue\", round(lam_max, 3))\nprint(\"max |w_gd - w_sklearn| =\", np.abs(w - np.r_[model.intercept_, model.coef_]).max())",
  "out": "largest eigenvalue 1.48\nmax |w_gd - w_sklearn| = 8.79296635503124e-14"
 },
 {
  "title": "Time-ordered validation",
  "desc": "Six forward-moving folds. Shuffled folds would leak the future.",
  "code": "from sklearn.model_selection import TimeSeriesSplit\n\ncv_err = []\nfor k, (tr, te) in enumerate(TimeSeriesSplit(n_splits=6, test_size=14).split(X_train)):\n    sc = StandardScaler().fit(X_train.iloc[tr])\n    m = Ridge(alpha=len(tr) * lam).fit(sc.transform(X_train.iloc[tr]), y_train.iloc[tr])\n    p_ = np.maximum(0, m.predict(sc.transform(X_train.iloc[te])))\n    err = y_train.iloc[te].values - p_\n    cv_err.extend(err)\n    print(f\"fold {k}: trained to {X_train.index[tr[-1]].date()}  RMSE {np.sqrt(np.mean(err ** 2)):.2f}\")\nsigma = np.sqrt(np.mean(np.square(cv_err)))\nprint(\"pooled cross-validated error sd:\", round(sigma, 2))",
  "out": "fold 0: trained to 2026-06-24  RMSE 31.10\nfold 1: trained to 2026-07-08  RMSE 25.33\nfold 2: trained to 2026-07-22  RMSE 19.94\nfold 3: trained to 2026-08-05  RMSE 23.00\nfold 4: trained to 2026-08-19  RMSE 33.48\nfold 5: trained to 2026-09-02  RMSE 20.42\npooled cross-validated error sd: 26.05"
 },
 {
  "title": "Accuracy metrics",
  "desc": "MAE, RMSE, bias, sMAPE and MASE, written out so each formula is visible.",
  "code": "def metrics(actual, forecast, y_train, m=7):\n    a, f = np.asarray(actual, float), np.asarray(forecast, float)\n    e = f - a\n    denom = np.abs(a) + np.abs(f)\n    ok = denom > 0\n    scale = np.mean(np.abs(y_train.values[m:] - y_train.values[:-m]))   # in-sample seasonal naive error\n    return {\"MAE\": np.mean(np.abs(e)), \"RMSE\": np.sqrt(np.mean(e ** 2)), \"bias\": e.mean(),\n            \"sMAPE %\": 100 * np.mean(2 * np.abs(e[ok]) / denom[ok]), \"MASE\": np.mean(np.abs(e)) / scale}\n\nnaive = np.repeat(y_train.iloc[-1], H)\nprint(\"ridge  \", {k: round(v, 2) for k, v in metrics(y_test, pred, y_train).items()})\nprint(\"naive  \", {k: round(v, 2) for k, v in metrics(y_test, naive, y_train).items()})",
  "out": "ridge   {'MAE': 14.44, 'RMSE': 20.94, 'bias': -3.25, 'sMAPE %': 9.83, 'MASE': 0.72}\nnaive   {'MAE': 55.84, 'RMSE': 62.36, 'bias': 55.06, 'sMAPE %': 33.76, 'MASE': 2.78}"
 },
 {
  "title": "Holt-Winters with statsmodels",
  "desc": "Damped additive trend and a weekly season, forecast over the held-out days.",
  "code": "from statsmodels.tsa.holtwinters import ExponentialSmoothing\n\nhw = ExponentialSmoothing(y_train, trend=\"add\", damped_trend=True,\n                          seasonal=\"add\", seasonal_periods=7).fit()\nhw_pred = np.maximum(0, hw.forecast(H).values)\nprint({k: round(float(hw.params[k]), 3) for k in [\"smoothing_level\", \"smoothing_trend\", \"smoothing_seasonal\", \"damping_trend\"]})\nprint(\"HW  \", {k: round(v, 2) for k, v in metrics(y_test, hw_pred, y_train).items()})\nblend = 0.5 * (pred + hw_pred)\nprint(\"blend\", {k: round(v, 2) for k, v in metrics(y_test, blend, y_train).items()})",
  "out": "{'smoothing_level': 0.107, 'smoothing_trend': 0.017, 'smoothing_seasonal': 0.064, 'damping_trend': 0.988}\nHW   {'MAE': 36.25, 'RMSE': 42.26, 'bias': 32.1, 'sMAPE %': 23.38, 'MASE': 1.8}\nblend {'MAE': 22.68, 'RMSE': 27.14, 'bias': 14.43, 'sMAPE %': 15.53, 'MASE': 1.13}"
 },
 {
  "title": "Safety stock, reorder point and EOQ",
  "desc": "Turn forecast error into an order rule.",
  "code": "from scipy.stats import norm\n\nL, service = 7, 0.95                    # lead time in days, cycle service level\nK, unit_cost, hold_rate = 25.0, 3.2, 0.25\nz = norm.ppf(service)\nmu_L = pred[:L].sum()                   # forecast demand over one lead time\nss = z * sigma * np.sqrt(L)             # sigma is the cross-validated error from the previous step\nrop = mu_L + ss\nD = y_train.iloc[-365:].mean() * 365    # annual demand\nh = hold_rate * unit_cost               # holding cost per unit per year\nQ = np.sqrt(2 * D * K / h)\nprint(f\"z={z:.3f}  safety stock={ss:.1f}  reorder point={rop:.1f}  EOQ={Q:.0f} units\")",
  "out": "z=1.645  safety stock=113.4  reorder point=1277.8  EOQ=1798 units"
 },
 {
  "title": "Inventory simulation",
  "desc": "Replay the held-out days under an (s, Q) policy and count lost sales.",
  "code": "def simulate(demand, rop, Q, L, start_inv, hold_day, K, pen):\n    inv, on_order, pipeline = start_inv, 0.0, {}\n    lost = hold = 0.0\n    orders = 0\n    for t, d in enumerate(demand):\n        arrived = pipeline.pop(t, 0.0)           # an order placed on day t arrives at the start of day t + L + 1\n        inv, on_order = inv + arrived, on_order - arrived\n        sold = min(inv, d)\n        lost += d - sold\n        inv -= sold\n        hold += inv\n        if inv + on_order <= rop:\n            q = Q * max(1, int(np.ceil((rop - inv - on_order) / Q)))\n            pipeline[t + L + 1] = pipeline.get(t + L + 1, 0.0) + q\n            on_order += q\n            orders += 1\n    cost = hold * hold_day + orders * K + lost * pen\n    return {\"fill rate\": 1 - lost / demand.sum(), \"lost units\": lost, \"orders\": orders, \"total cost\": cost}\n\nQ = int(round(Q))\nres = simulate(y_test.values, rop, Q, L, start_inv=Q / 2 + mu_L, hold_day=h / 365, K=K, pen=0.5 * unit_cost)\nprint({k: round(float(v), 3) for k, v in res.items()})",
  "out": "{'fill rate': 1.0, 'lost units': 0.0, 'orders': 7.0, 'total cost': 382.723}"
 }
];
