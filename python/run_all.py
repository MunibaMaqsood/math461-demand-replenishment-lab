"""Run the ten examples in order, exactly as a notebook would. Usage: python python/run_all.py"""
import glob, os, pathlib
here = pathlib.Path(__file__).resolve().parent
os.chdir(here)                                   # the examples read water_sales.csv from this folder
ns = {}
for f in sorted(glob.glob("examples/*.py")):
    lines = open(f).read().split("\n")
    print("\n=== " + lines[0].lstrip("# ").split(" | ")[0] + " ===")
    exec(compile("\n".join(lines[1:]), f, "exec"), ns)
