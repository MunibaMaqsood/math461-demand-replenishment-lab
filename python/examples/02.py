# Clean outliers and gaps | Compare each day with the median of the same weekday three weeks either side, scaled by the MAD.
def local_stats(s, i, weeks=3):
    vals = [s.iloc[i + 7 * k] for k in range(-weeks, weeks + 1)
            if k != 0 and 0 <= i + 7 * k < len(s) and not np.isnan(s.iloc[i + 7 * k])]
    med = np.median(vals)
    mad = np.median(np.abs(np.array(vals) - med))
    return med, max(1.4826 * mad, 0.08 * med, 1.0)

def clean(s, thr=4.0):
    out, flag = s.copy(), pd.Series("", index=s.index)
    for i in range(len(s)):
        med, scale = local_stats(s, i)
        if np.isnan(s.iloc[i]):
            out.iloc[i], flag.iloc[i] = med, "missing"
        elif abs(s.iloc[i] - med) / scale > thr:
            out.iloc[i], flag.iloc[i] = med, "outlier"
    return out, flag

y_clean, flag = clean(y)
print(flag.value_counts())
