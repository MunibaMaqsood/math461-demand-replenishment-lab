"""Bundle src/*.js and src/style.css into one standalone index.html (no build chain, no dependencies)."""
import pathlib
root = pathlib.Path(__file__).resolve().parent.parent
src = root / "src"
order = ["core.js", "charts.js", "state.js", "tab-data.js", "tab-labs.js", "tab-eval.js", "tab-rep.js",
         "tab-text.js", "pyex.js", "tab-official.js", "main.js"]
js = "".join((src / f).read_text() + "\n" for f in order)
assert "</script" not in js
css = (src / "style.css").read_text()
desc = ("Interactive laboratory for demand forecasting and inventory replenishment: ridge regression by gradient descent, "
        "Holt-Winters smoothing, honest validation and a reorder-point simulator.")
html = f"""<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>Demand replenishment lab</title>
<meta name="description" content="{desc}">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600&family=JetBrains+Mono:wght@400;500&family=Space+Grotesk:wght@500;600&display=swap" rel="stylesheet">
<style>
:root {{ color-scheme: light; }}
body {{ margin: 0; }}
[hidden] {{ display: none !important; }}
img {{ max-width: 100%; }}
{css}
</style>
</head>
<body>
<div id="app"></div>
<noscript>This laboratory needs JavaScript to run.</noscript>
<script>
{js}
</script>
</body>
</html>
"""
(root / "index.html").write_text(html)
print("index.html written,", len(html) // 1024, "KB")
