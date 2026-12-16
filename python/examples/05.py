# Gradient descent from scratch | Minimize J(w) = 1/2n |Xw - y|^2 + lambda/2 |w|^2 and compare with scikit-learn.
def ridge_gd(X, y, lam, lr, iters):
    n, p = X.shape
    Xb = np.c_[np.ones(n), X]
    w, pen = np.zeros(p + 1), np.r_[0.0, np.ones(p)]       # the intercept is not penalized
    for _ in range(iters):
        grad = Xb.T @ (Xb @ w - y) / n + lam * pen * w
        w -= lr * grad
    return w

Xs = scaler.transform(X_train)
Xb = np.c_[np.ones(len(Xs)), Xs]
A = Xb.T @ Xb / len(Xs) + lam * np.diag(np.r_[0.0, np.ones(Xs.shape[1])])
lam_max = np.linalg.eigvalsh(A).max()                      # step size must stay below 2 / lam_max
w = ridge_gd(Xs, y_train.values, lam, lr=1 / lam_max, iters=4000)
print("largest eigenvalue", round(lam_max, 3))
print("max |w_gd - w_sklearn| =", np.abs(w - np.r_[model.intercept_, model.coef_]).max())
