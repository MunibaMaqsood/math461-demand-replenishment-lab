# Ridge regression with scikit-learn | Standardize, fit, forecast the held-out days. Our penalty lambda equals alpha / n.
from sklearn.linear_model import Ridge
from sklearn.preprocessing import StandardScaler

lam = 0.01
scaler = StandardScaler().fit(X_train)
model = Ridge(alpha=len(X_train) * lam).fit(scaler.transform(X_train), y_train)
pred = np.maximum(0, model.predict(scaler.transform(X_test)))
print("intercept", round(model.intercept_, 3))
print(dict(zip(X_train.columns, model.coef_.round(3))))
