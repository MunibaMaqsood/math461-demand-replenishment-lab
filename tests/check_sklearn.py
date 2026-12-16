"""Compare the JavaScript ridge solver with scikit-learn on the same design matrix.
Run `node tests/test_core.js` first; it writes tests/.xcheck.json."""
import json, pathlib
import numpy as np
from sklearn.linear_model import Ridge

d = json.load(open(pathlib.Path(__file__).with_name(".xcheck.json")))
n, p, lam = d["n"], d["p"], d["lambda"]
X = np.array(d["X"]).reshape(n, p)
y = np.array(d["y"])
m = Ridge(alpha=n * lam, fit_intercept=True).fit(X[:, 1:], y)      # our lambda equals alpha / n
w = np.r_[m.intercept_, m.coef_]
gap = np.abs(w - np.array(d["w"])).max()
print(f"max |w_js - w_sklearn| = {gap:.2e}")
assert gap < 1e-9, "JavaScript and scikit-learn disagree"
print("OK")
