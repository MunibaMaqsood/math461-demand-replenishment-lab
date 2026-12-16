# Safety stock, reorder point and EOQ | Turn forecast error into an order rule.
from scipy.stats import norm

L, service = 7, 0.95                    # lead time in days, cycle service level
K, unit_cost, hold_rate = 25.0, 3.2, 0.25
z = norm.ppf(service)
mu_L = pred[:L].sum()                   # forecast demand over one lead time
ss = z * sigma * np.sqrt(L)             # sigma is the cross-validated error from the previous step
rop = mu_L + ss
D = y_train.iloc[-365:].mean() * 365    # annual demand
h = hold_rate * unit_cost               # holding cost per unit per year
Q = np.sqrt(2 * D * K / h)
print(f"z={z:.3f}  safety stock={ss:.1f}  reorder point={rop:.1f}  EOQ={Q:.0f} units")
