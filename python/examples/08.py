# Holt-Winters with statsmodels | Damped additive trend and a weekly season, forecast over the held-out days.
from statsmodels.tsa.holtwinters import ExponentialSmoothing

hw = ExponentialSmoothing(y_train, trend="add", damped_trend=True,
                          seasonal="add", seasonal_periods=7).fit()
hw_pred = np.maximum(0, hw.forecast(H).values)
print({k: round(float(hw.params[k]), 3) for k in ["smoothing_level", "smoothing_trend", "smoothing_seasonal", "damping_trend"]})
print("HW  ", {k: round(v, 2) for k, v in metrics(y_test, hw_pred, y_train).items()})
blend = 0.5 * (pred + hw_pred)
print("blend", {k: round(v, 2) for k, v in metrics(y_test, blend, y_train).items()})
