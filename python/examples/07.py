# Accuracy metrics | MAE, RMSE, bias, sMAPE and MASE, written out so each formula is visible.
def metrics(actual, forecast, y_train, m=7):
    a, f = np.asarray(actual, float), np.asarray(forecast, float)
    e = f - a
    denom = np.abs(a) + np.abs(f)
    ok = denom > 0
    scale = np.mean(np.abs(y_train.values[m:] - y_train.values[:-m]))   # in-sample seasonal naive error
    return {"MAE": np.mean(np.abs(e)), "RMSE": np.sqrt(np.mean(e ** 2)), "bias": e.mean(),
            "sMAPE %": 100 * np.mean(2 * np.abs(e[ok]) / denom[ok]), "MASE": np.mean(np.abs(e)) / scale}

naive = np.repeat(y_train.iloc[-1], H)
print("ridge  ", {k: round(v, 2) for k, v in metrics(y_test, pred, y_train).items()})
print("naive  ", {k: round(v, 2) for k, v in metrics(y_test, naive, y_train).items()})
