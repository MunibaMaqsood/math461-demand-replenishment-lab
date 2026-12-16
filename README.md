<<<<<<< HEAD
<div align="center">

# Demand & Replenishment Lab

**Forecast the demand. Then decide what to order.**

An interactive machine learning laboratory where a visitor cleans a sales history, trains models written from scratch, tests them on days they have never seen, and turns the forecast error into a reorder point.

[![Live demo](https://img.shields.io/badge/live%20demo-open%20the%20lab-0B5C7D?style=for-the-badge)](https://YOUR-USERNAME.github.io/math461-demand-replenishment-lab/)
&nbsp;
![Course](https://img.shields.io/badge/MATH%20461-Machine%20Learning-14212B?style=for-the-badge)

![JavaScript](https://img.shields.io/badge/JavaScript-no%20libraries-F7DF1E?logo=javascript&logoColor=black)
![Python](https://img.shields.io/badge/Python-3.10%2B-3776AB?logo=python&logoColor=white)
![scikit-learn](https://img.shields.io/badge/checked%20against-scikit--learn-F7931E?logo=scikitlearn&logoColor=white)
![License](https://img.shields.io/badge/license-MIT-2A7447)

<sub>CASPAM · Bahauddin Zakariya University, Multan · Fall 2026 · BS Mathematics, Semester VII</sub>

<br>

<a href="docs/screenshots/overview.png"><img src="docs/screenshots/overview.png" alt="Overview page of the lab" width="860"></a>

</div>

<br>

> [!NOTE]
> Everything runs in the browser. No server, no account, no paid service and no API key. The whole site is one `index.html` file built from plain JavaScript.

---

## Contents

[Highlights](#highlights) · [A tour](#a-tour) · [The mathematics](#the-mathematics) · [Verification](#verification) · [Quick start](#quick-start) · [Repository layout](#repository-layout) · [Course coverage](#course-coverage-and-roadmap) · [AI use declaration](#ai-use-and-original-contributions) · [References](#references)

---

## Highlights

| | |
|:--|:--|
| **Written from scratch** | Ridge regression (gradient descent and normal equation), Holt-Winters smoothing, error metrics, rolling-origin cross-validation, the inverse normal CDF, EOQ and an inventory simulator. No machine learning library. |
| **Honest validation** | Time-ordered held-out test, six rolling folds, residual diagnostics, interval coverage and an automatic pass/fail checklist that also flags its own weak spot. |
| **Known ground truth** | Three synthetic products whose true demand curve is stored, so every forecast can be judged against the truth, not only against noisy data. |
| **From forecast to decision** | Cross-validated forecast error sets the safety stock. The simulator replays the policy and 200 Monte Carlo futures compare it with fixed reorder rules. |
| **Animated and interactive** | Watch gradient descent walk downhill, drag the learning rate past its stability limit, change the lead time and see the order rule respond. |
| **Light and dark themes** | Responsive down to a phone screen, keyboard focus visible, charts readable in both themes. |

<br>

## A tour

<table>
<tr>
<td width="50%"><a href="docs/screenshots/regression-lab.png"><img src="docs/screenshots/regression-lab.png" alt="Regression lab"></a><br><b>Regression lab.</b> Gradient descent against the closed-form solution, with a bias and variance chart.</td>
<td width="50%"><a href="docs/screenshots/evaluate.png"><img src="docs/screenshots/evaluate.png" alt="Evaluate tab"></a><br><b>Evaluate.</b> Held-out forecasts of six models, MASE, and rolling-origin cross-validation.</td>
</tr>
<tr>
<td width="50%"><a href="docs/screenshots/replenish.png"><img src="docs/screenshots/replenish.png" alt="Replenish tab"></a><br><b>Replenish.</b> Simulated inventory, reorder point, order recommendation and Monte Carlo.</td>
<td width="50%"><a href="docs/screenshots/what-if.png"><img src="docs/screenshots/what-if.png" alt="What-if tab"></a><br><b>What-if.</b> Slower supplier, demand surge or noisier forecast against your baseline.</td>
</tr>
</table>

| Tab | What a visitor does |
|:--|:--|
| **Data** | Flags outliers and gaps, chooses repairs, sees weekly and yearly structure, uploads a CSV. |
| **Regression lab** | Plays gradient descent from zero, scrubs the run, changes features, λ, window and learning rate. |
| **Smoothing lab** | Tunes α, β, γ and φ, optimizes on training data, reads the error landscape. |
| **Evaluate** | Compares six models against baselines, checks residuals and interval coverage. |
| **Replenish** | Gets an order recommendation and replays the policy over the held-out days. |
| **What-if** | Stresses lead time, service level, forecast error and demand, and ranks models by inventory cost. |
| **Math** | Reads each derivation beside the live numbers from the current settings. |
| **Python lab** | Runs ten tested scikit-learn and NumPy examples of the same pipeline. |
| **Viva, Coverage, About** | Prepares for questions, shows what is built and what is not, lists data, references and declarations. |

<br>

## The mathematics

**Ridge regression.** Demand on day $t$ is $\hat y(t) = x(t)^\top w$ for calendar features $x(t)$. Weights minimize

$$J(w) = \frac{1}{2n}\lVert Xw - y\rVert^2 + \frac{\lambda}{2}\lVert w_{1:}\rVert^2, \qquad \nabla J(w) = \frac{1}{n}X^\top(Xw-y) + \lambda\tilde w .$$

Gradient descent $w \leftarrow w - \eta\nabla J(w)$ converges exactly when $0 < \eta < 2/\lambda_{\max}(A)$ with $A = X^\top X/n + \lambda I_0$. The lab computes $\lambda_{\max}$ and shows the limit.

**Holt-Winters** keeps a level, a damped trend and seven weekly offsets, each a weighted average of new evidence and the old state.

**From forecast to order.** With lead time $L$, forecast error standard deviation $\sigma$ and target service level $\alpha$:

$$SS = z_\alpha\,\sigma\sqrt{L}, \qquad ROP = \mu_L + SS, \qquad Q^{*} = \sqrt{\frac{2DK}{h}} .$$

<br>

## Verification

| Check | Result |
|:--|:--|
| Gradient descent against the normal equation, three products | largest weight gap below $3\times10^{-13}$ |
| The same ridge problem in scikit-learn `Ridge` | largest weight gap $\approx 9\times10^{-14}$ |
| Inverse normal CDF at 90%, 95%, 97.5%, 99.9% | matches published quantiles to $10^{-5}$ |
| Learning rate above $2/\lambda_{\max}$ | diverges, as theory predicts |
| Cleaner against injected spikes and gaps | all gaps and most spikes found |
| Inventory never negative, units conserved | holds in every simulation |
| Ten Python examples | run end to end, output shown in the lab |

Reproduce them yourself:

```bash
node tests/test_core.js          # numerical checks of the JavaScript core
python tests/check_sklearn.py    # same ridge problem solved by scikit-learn
```

<br>

## Quick start

```bash
git clone https://github.com/YOUR-USERNAME/math461-demand-replenishment-lab.git
cd math461-demand-replenishment-lab

# 1. Open the website: double-click index.html, or serve it
python -m http.server 8000       # then visit http://localhost:8000

# 2. Run the Python examples
pip install -r python/requirements.txt
python python/run_all.py

# 3. Rebuild index.html after editing anything in src/
python tools/genpy.py && python tools/build.py
```

**Publish it.** In the repository go to **Settings → Pages**, choose **Deploy from a branch**, select `main` and `/ (root)`, and save. The site appears at `https://YOUR-USERNAME.github.io/math461-demand-replenishment-lab/`.

<br>

## Repository layout

```text
math461-demand-replenishment-lab/
├── index.html            the complete website, one file
├── src/
│   ├── core.js           numerical engine: ridge, Holt-Winters, metrics, CV, inventory
│   ├── charts.js         small SVG chart engine with tooltips and theming
│   ├── state.js          shared settings and cached computations
│   ├── tab-*.js          one file per group of tabs
│   ├── main.js           page shell and routing
│   └── style.css         design tokens, light and dark themes
├── python/
│   ├── examples/         the ten numbered examples
│   ├── run_all.py        runs them in order
│   └── water_sales.csv   demo dataset
├── tests/                JavaScript tests and the scikit-learn cross-check
├── tools/                build scripts
└── docs/screenshots/     images used in this README
```

<br>

## Course coverage and roadmap

The competition asks for all 19 course topics. This repository is honest about where it stands.

| Area | Done | Partly | Not yet |
|:--|:--|:--|:--|
| Foundations (8) | Data wrangling, feature engineering, model training and validation | Introduction, mathematical foundations, data representation, scikit-learn, data acquisition | |
| Supervised (7) | Linear regression | | kNN, Naive Bayes, logistic regression, SVM, decision trees, random forests |
| Unsupervised (3) | | | PCA, manifold learning, k-means |
| Integrated (1) | | | Face detection pipeline |

**Roadmap**

- [x] End-to-end project: demand forecasting and replenishment
- [x] Ten tested Python examples
- [x] Twenty interactive 2D charts
- [ ] k-means, PCA and kNN labs, each with animation and a 3D view
- [ ] Remaining supervised topics and the face detection pipeline
- [ ] Three real-world datasets with source and licence
- [ ] Scored assessment quiz with at least 30 questions

> [!IMPORTANT]
> The three datasets in this repository are synthetic and are generated by the code in `src/core.js`. They contain no personal data. These are educational demonstrations, not production forecasting or inventory systems.

<br>

## AI use and original contributions

> [!WARNING]
> Draft. Complete the bracketed parts honestly before you submit.

**AI use.** The code, charts and explanatory text were drafted with Claude (Anthropic) and then tested as described under [Verification](#verification).

**What I verified myself.** `[Describe what you re-derived by hand, re-ran, or changed.]`

**My original contributions.** `[List your own work: the choice of problem and data, parameter choices, extensions you wrote, experiments you designed, your interpretation.]`

<br>

## References

1. Hyndman, R. J. and Athanasopoulos, G. *Forecasting: Principles and Practice*, 3rd ed., OTexts. https://otexts.com/fpp3
2. Hyndman, R. J. and Koehler, A. B. (2006). Another look at measures of forecast accuracy. *International Journal of Forecasting* 22(4).
3. Winters, P. R. (1960). Forecasting sales by exponentially weighted moving averages. *Management Science* 6(3).
4. Hoerl, A. E. and Kennard, R. W. (1970). Ridge regression: biased estimation for nonorthogonal problems. *Technometrics* 12(1).
5. Harris, F. W. (1913). How many parts to make at once. *Factory, The Magazine of Management* 10(2).
6. Silver, E. A., Pyke, D. F. and Thomas, D. J. *Inventory and Production Management in Supply Chains*, 4th ed., CRC Press, 2016.
7. Pedregosa, F. et al. (2011). Scikit-learn: machine learning in Python. *Journal of Machine Learning Research* 12.

<br>

<div align="center">

**Student:** YOUR NAME · **Roll number:** YOUR ROLL NUMBER · **Course instructor:** Prof. Dr. Imran Javaid

Released under the [MIT License](LICENSE).

</div>
=======
# math461-demand-replenishment-lab
>>>>>>> aab405f3d332019f4459ddb41d0dbedc6d1274e5
