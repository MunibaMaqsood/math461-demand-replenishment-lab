# Inventory simulation | Replay the held-out days under an (s, Q) policy and count lost sales.
def simulate(demand, rop, Q, L, start_inv, hold_day, K, pen):
    inv, on_order, pipeline = start_inv, 0.0, {}
    lost = hold = 0.0
    orders = 0
    for t, d in enumerate(demand):
        arrived = pipeline.pop(t, 0.0)           # an order placed on day t arrives at the start of day t + L + 1
        inv, on_order = inv + arrived, on_order - arrived
        sold = min(inv, d)
        lost += d - sold
        inv -= sold
        hold += inv
        if inv + on_order <= rop:
            q = Q * max(1, int(np.ceil((rop - inv - on_order) / Q)))
            pipeline[t + L + 1] = pipeline.get(t + L + 1, 0.0) + q
            on_order += q
            orders += 1
    cost = hold * hold_day + orders * K + lost * pen
    return {"fill rate": 1 - lost / demand.sum(), "lost units": lost, "orders": orders, "total cost": cost}

Q = int(round(Q))
res = simulate(y_test.values, rop, Q, L, start_inv=Q / 2 + mu_L, hold_day=h / 365, K=K, pen=0.5 * unit_cost)
print({k: round(float(v), 3) for k, v in res.items()})
