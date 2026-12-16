# Time-ordered validation | Six forward-moving folds. Shuffled folds would leak the future.
from sklearn.model_selection import TimeSeriesSplit

cv_err = []
for k, (tr, te) in enumerate(TimeSeriesSplit(n_splits=6, test_size=14).split(X_train)):
    sc = StandardScaler().fit(X_train.iloc[tr])
    m = Ridge(alpha=len(tr) * lam).fit(sc.transform(X_train.iloc[tr]), y_train.iloc[tr])
    p_ = np.maximum(0, m.predict(sc.transform(X_train.iloc[te])))
    err = y_train.iloc[te].values - p_
    cv_err.extend(err)
    print(f"fold {k}: trained to {X_train.index[tr[-1]].date()}  RMSE {np.sqrt(np.mean(err ** 2)):.2f}")
sigma = np.sqrt(np.mean(np.square(cv_err)))
print("pooled cross-validated error sd:", round(sigma, 2))
