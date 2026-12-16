# Feature engineering | Trend, weekday dummies and yearly sine and cosine waves.
def make_features(index, K=3):
    t = np.arange(len(index))
    X = pd.DataFrame({"trend": t}, index=index)
    for d, name in enumerate(["Mon", "Tue", "Wed", "Thu", "Fri", "Sat"]):   # Sunday is the baseline
        X[name] = (index.dayofweek == d).astype(float)
    for k in range(1, K + 1):
        X[f"sin{k}"] = np.sin(2 * np.pi * k * t / 365.25)
        X[f"cos{k}"] = np.cos(2 * np.pi * k * t / 365.25)
    return X

H = 90                                           # days held out at the end
X = make_features(y_clean.index)
X_train, X_test = X.iloc[:-H], X.iloc[-H:]
y_train, y_test = y_clean.iloc[:-H], y_clean.iloc[-H:]
print(X_train.shape, X_test.shape)
