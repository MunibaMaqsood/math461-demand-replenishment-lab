# Load and inspect | Read the daily sales file, make the calendar regular and count gaps.
import numpy as np
import pandas as pd

df = pd.read_csv("water_sales.csv", parse_dates=["date"], index_col="date").asfreq("D")
y = df["units"]
print(len(y), "days from", y.index.min().date(), "to", y.index.max().date())
print("missing days:", int(y.isna().sum()))
print(y.describe().round(1))
