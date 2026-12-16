"""Run the Python examples, capture their real output, and write src/pyex.js for the Python lab tab."""
import contextlib, glob, io, json, os, pathlib, re
root = pathlib.Path(__file__).resolve().parent.parent
os.chdir(root / "python")
ns, items = {}, []
for f in sorted(glob.glob("examples/*.py")):
    lines = open(f).read().split("\n")
    head = lines[0].lstrip("# ").split(" | ")
    code = "\n".join(lines[1:]).strip("\n")
    buf = io.StringIO()
    with contextlib.redirect_stdout(buf):
        exec(compile(code, f, "exec"), ns)
    out = buf.getvalue()
    out = re.sub(r"np\.(?:float|int)64\(([^)]*)\)", r"\1", out)
    items.append({"title": head[0], "desc": head[1] if len(head) > 1 else "", "code": code, "out": out.strip()})
(root / "src" / "pyex.js").write_text("const PYEX = " + json.dumps(items, indent=1) + ";\n")
print(len(items), "examples written to src/pyex.js")
