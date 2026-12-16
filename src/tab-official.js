/* ============================================================
   Competition requirements: official rubric, topic coverage, readiness, About, Python lab
   Statuses are written by hand and describe what this site really contains.
   ============================================================ */
const PROFILE = {                       // EDIT: replace these placeholders before submission
  name: 'Your name', roll: 'Your roll number', program: 'BS Mathematics, Semester VII',
  website: '', github: ''
};
const isSet = v => v && !/^Your /.test(v);

const ST = { good: ['strong', 'good'], warn: ['partial', 'warn'], bad: ['missing', 'bad'] };
const stPill = s => `<span class="pill ${ST[s][1]}">${ST[s][0]}</span>`;

const OFFICIAL_RUBRIC = [
  ['Course coverage and concepts', 10, 'One topic in depth (linear regression), four partly. Concept cards and viva notes.', 'warn', 'coverage'],
  ['Mathematical correctness', 15, 'Derivations with live numbers for regression, smoothing, metrics and inventory rules.', 'good', 'math'],
  ['Interactive 2D visualization', 7, 'Twenty hoverable charts: fits, loss curves, forecasts, residuals, inventory traces.', 'good', 'data'],
  ['Interactive 3D visualization', 8, 'Not built yet.', 'bad', 'coverage'],
  ['Algorithm animations', 8, 'Gradient descent with play, pause and scrub. Seven more are needed.', 'warn', 'regression'],
  ['Dynamic simulations', 10, 'Gradient descent, smoothing, inventory replay, Monte Carlo, rolling validation.', 'warn', 'replenish'],
  ['What-if analysis', 10, 'Scenario sliders with baseline comparison, service-level sweep, model leaderboard.', 'warn', 'whatif'],
  ['Digital artifacts and applications', 12, 'Replenishment advisor, newsvendor calculator, data cleaning workbench. Two more needed.', 'warn', 'replenish'],
  ['End-to-end ML project', 5, 'Demand forecasting and replenishment, from problem to decision.', 'good', 'overview'],
  ['Website design and UX', 5, 'Tab navigation, light and dark themes, phone layout, keyboard focus.', 'good', 'overview'],
  ['Technical quality', 5, 'Core checked against scikit-learn. GitHub repository and code documentation still to do.', 'warn', 'python'],
  ['Originality and presentation', 5, 'Forecast error drives safety stock. Your own contributions and live demo to add.', 'warn', 'about']
];

const TOPICS = [
  ['Foundations', [
    [1, 'Introduction to ML', 'warn', 'Concept cards on the Math tab', 'math'],
    [2, 'Mathematical foundations', 'warn', 'Regression, smoothing, metrics and inventory mathematics. No separate linear algebra or probability primer.', 'math'],
    [3, 'Data representation', 'warn', 'A time series as a feature matrix, shown in the regression lab', 'regression'],
    [4, 'Scikit-learn', 'warn', 'Ridge, scaling and time-series splits in the Python lab', 'python'],
    [5, 'Data acquisition and web scraping', 'warn', 'CSV upload only. No scraping.', 'data'],
    [6, 'Data wrangling and preprocessing', 'good', 'Outlier detection, imputation choices, effect on error', 'data'],
    [7, 'Feature engineering', 'good', 'Trend, weekday, Fourier and promotion features with a bias-variance chart', 'regression'],
    [8, 'Model training and validation', 'good', 'Held-out test, rolling-origin validation, overfitting', 'evaluate']]],
  ['Supervised learning', [
    [9, 'k-Nearest Neighbors', 'bad', 'Not built yet', 'coverage'],
    [10, 'Naive Bayes', 'bad', 'Not built yet', 'coverage'],
    [11, 'Linear regression', 'good', 'Ridge by gradient descent and normal equation, animated', 'regression'],
    [12, 'Logistic regression', 'bad', 'Not built yet', 'coverage'],
    [13, 'Support Vector Machines', 'bad', 'Not built yet', 'coverage'],
    [14, 'Decision trees', 'bad', 'Not built yet', 'coverage'],
    [15, 'Random forests', 'bad', 'Not built yet', 'coverage']]],
  ['Unsupervised learning', [
    [16, 'Principal Component Analysis', 'bad', 'Not built yet', 'coverage'],
    [17, 'Manifold learning (MDS, Isomap, LLE)', 'bad', 'Not built yet', 'coverage'],
    [18, 'k-Means clustering', 'bad', 'Not built yet', 'coverage']]],
  ['Integrated application', [
    [19, 'Face detection pipeline', 'bad', 'Not built yet', 'coverage']]]
];

const READY = () => {
  const qa = QA.reduce((n, s) => n + s[1].length, 0);
  return [
    ['Interactive 2D visualizations', 10, 20, 'good', 'Counted across all tabs'],
    ['Interactive 3D visualizations', 5, 0, 'bad', 'None yet'],
    ['Algorithm animations', 8, 1, 'warn', 'Gradient descent only'],
    ['Computational simulations', 10, 7, 'warn', 'Gradient descent, smoothing fit, rolling validation, inventory replay, Monte Carlo, scenario engine, newsvendor'],
    ['What-if scenarios with interpretation', 10, 4, 'warn', 'Lead time, service level, forecast error, demand surge. Interpretation text is brief.'],
    ['Functional digital artifacts', 5, 3, 'warn', 'Replenishment advisor, newsvendor calculator, data cleaning workbench'],
    ['Real-world datasets', 3, 0, 'bad', 'The three datasets are synthetic. Add real ones with source and licence.'],
    ['Model comparison experiments', 3, 3, 'good', 'Held-out test, rolling validation, policy cost by model'],
    ['Assessment questions', 30, qa, qa >= 30 ? 'good' : 'warn', 'Viva questions with answers. A scored quiz is still needed.'],
    ['Python examples', 10, PYEX.length, 'good', 'Tested end to end on the demo file'],
    ['End-to-end ML project', 1, 1, 'good', 'Demand forecasting and replenishment'],
    ['Public GitHub repository', 1, isSet(PROFILE.github) ? 1 : 0, isSet(PROFILE.github) ? 'good' : 'bad', 'Create it and add the link in PROFILE']
  ];
};

function copyText(text, btn, hint) {
  const orig = btn.textContent;
  const flash = m => { btn.textContent = m; setTimeout(() => { btn.textContent = orig; }, 1500); };
  const fallback = () => {
    if (hint) { const r = document.createRange(); r.selectNodeContents(hint); const s = getSelection(); s.removeAllRanges(); s.addRange(r); }
    flash('Selected: press Ctrl+C');
  };
  try { navigator.clipboard.writeText(text).then(() => flash('Copied'), fallback); } catch (e) { fallback(); }
}

TABS.coverage = {
  build() {
    $('#tab-coverage').innerHTML = `
      <div class="head"><span class="lab">Competition requirements</span><h2>Syllabus coverage and readiness</h2>
        <p>The competition asks for all 19 course topics, minimum counts of visualizations, animations, simulations and artifacts, and a complete project. This page lists what exists on this site today and what does not, so nothing is promised that is not built.</p></div>
      <div class="kpis" id="c-kpis"></div>
      <div class="card"><h3>The 19 course topics</h3><div class="tw" style="margin-top:10px"><table class="t" id="c-topics"></table></div>
        <p class="note" style="margin-top:10px">Gaussian mixture models and kernel density estimation are excluded from the course.</p></div>
      <div class="card"><h3>Minimum deliverables</h3><div class="tw" style="margin-top:10px"><table class="t" id="c-ready"></table></div></div>
      <div class="card"><h3>What every algorithm page must explain</h3>
        <p>Definition, motivation, working steps, applications, suitability, mathematical formulation, a worked numerical example, visualization, animation, simulation, what-if analysis, Python implementation, evaluation, limitations and assessment questions.</p>
        <div class="tw"><table class="t" id="c-algo"></table></div></div>
      <div class="card"><h3>Rules to remember at submission</h3>
        <div class="tw"><table class="t"><tbody>
          <tr><th>Individual work</th><td class="wrapc">One website per student, public URL and public GitHub repository.</td></tr>
          <tr><th>Credit sources</th><td class="wrapc">Datasets, external code, libraries and references must be credited. No confidential or personal data. Follow data licences.</td></tr>
          <tr><th>AI use</th><td class="wrapc">Permitted, but disclose it and identify your own contributions. Be able to explain, verify and modify everything.</td></tr>
          <tr><th>Free to use</th><td class="wrapc">Core features must work without paid subscriptions or API credits. This site runs entirely in the browser.</td></tr>
          <tr><th>Live demonstration</th><td class="wrapc">Ranking uses working features only. Judges will change inputs in a random what-if challenge, then hold a viva.</td></tr>
          <tr><th>Demonstration, not production</th><td class="wrapc">State clearly that these are educational demonstrations, not production inventory or forecasting systems.</td></tr>
        </tbody></table></div></div>`;
  },
  update() {
    const flat = TOPICS.flatMap(g => g[1]), n = s => flat.filter(t => t[2] === s).length;
    const ready = READY(), met = ready.filter(r => r[3] === 'good').length;
    $('#c-kpis').innerHTML = `
      <div class="kpi good"><span class="lab">Topics covered</span><b>${n('good')} of 19</b><small>${n('warn')} partly, ${n('bad')} not built</small></div>
      <div class="kpi ${met >= 8 ? 'good' : 'warn'}"><span class="lab">Deliverable minimums met</span><b>${met} of ${ready.length}</b><small>counts in the table below</small></div>
      <div class="kpi bad"><span class="lab">Biggest gaps</span><b style="font-size:1rem">3D views, animations, real datasets</b><small>and 10 untouched topics</small></div>`;
    $('#c-topics').innerHTML = '<thead><tr><th>#</th><th>Topic</th><th>Status</th><th>Where, or what is missing</th></tr></thead><tbody>' +
      TOPICS.map(g => `<tr><td colspan="4" class="lab" style="padding-top:14px">${g[0]}</td></tr>` + g[1].map(t => `<tr><td class="n">${t[0]}</td><td class="wrapc">${t[1]}</td><td>${stPill(t[2])}</td><td class="wrapc">${t[4] === 'coverage' ? t[3] : `<a href="#${t[4]}">${t[3]}</a>`}</td></tr>`).join('')).join('') + '</tbody>';
    $('#c-ready').innerHTML = '<thead><tr><th>Deliverable</th><th class="n">Required</th><th class="n">On this site</th><th>Status</th><th>Note</th></tr></thead><tbody>' +
      ready.map(r => `<tr><td class="wrapc">${r[0]}</td><td class="n">${r[1]}</td><td class="n">${r[2]}</td><td>${stPill(r[3])}</td><td class="wrapc" style="color:var(--muted)">${r[4]}</td></tr>`).join('') + '</tbody>';
    const algo = [['Definition and motivation', 'good', 'Page headers, math tab'], ['Mathematical formulation', 'good', 'Math tab'], ['Worked numerical example', 'warn', 'Live numbers beside each formula, no step-by-step hand calculation'],
      ['Visualization, animation, simulation', 'good', 'Regression lab'], ['What-if analysis', 'warn', 'Learning rate, K, λ, window. No written interpretation.'], ['Python implementation', 'good', 'Python lab'],
      ['Evaluation and limitations', 'good', 'Evaluate tab, viva notes'], ['Assessment questions on the page', 'bad', 'Not attached to the lab yet']];
    $('#c-algo').innerHTML = '<thead><tr><th>Element</th><th>Linear regression page</th><th>Where</th></tr></thead><tbody>' + algo.map(a => `<tr><td>${a[0]}</td><td>${stPill(a[1])}</td><td class="wrapc" style="color:var(--muted)">${a[2]}</td></tr>`).join('') + '</tbody>';
  }
};

TABS.about = {
  build() {
    $('#tab-about').innerHTML = `
      <div class="head"><span class="lab">About, datasets and references</span><h2>Profile, data sources and declarations</h2></div>
      <div class="grid">
        <div class="card"><h3>Student profile</h3><div class="tw"><table class="t" id="a-prof"></table></div>
          <p class="note" style="margin-top:10px">Placeholders show in amber. Edit PROFILE at the top of the page source, then republish.</p></div>
        <div class="card"><h3>Submission details</h3><p class="sub">The six items the instructor asks for.</p><div class="tw"><table class="t" id="a-sub"></table></div></div>
      </div>
      <div class="card"><h3>Project description</h3>
        <p>This website teaches demand forecasting and inventory replenishment through experiments. A visitor can clean a sales history, fit a ridge regression by gradient descent, tune Holt-Winters smoothing, test every model on days it has not seen, and turn the forecast error into a reorder point, safety stock and order quantity. A simulator then replays the policy and a Monte Carlo test compares it with fixed rules.</p>
        <p class="note warn">These are educational demonstrations on synthetic data. They are not production forecasting or inventory systems, and the costs, prices and lead times are example values.</p></div>
      <div class="card"><h3>Dataset repository</h3><div class="tw" style="margin-top:8px"><table class="t" id="a-data"></table></div>
        <div id="a-csv" style="margin-top:12px" hidden><textarea id="a-csv-t" readonly rows="6" style="width:100%;font-family:var(--font-mono);font-size:.74rem;background:var(--surface-2);color:var(--ink);border:1px solid var(--line);border-radius:6px;padding:8px"></textarea></div>
        <p class="note" style="margin-top:10px">Real-world data is still to be added: for each dataset record the source, licence, collection date, number of rows and a link. Uploaded files are processed inside your browser and never sent anywhere.</p></div>
      <div class="card"><h3>AI-use and original-contribution declaration</h3>
        <p class="note warn">Draft. Complete the bracketed parts honestly before submitting.</p>
        <div class="eq" style="white-space:pre-wrap">AI use.  The code, charts and explanatory text of this website were drafted with
Claude (Anthropic) and then tested. The numerical core was checked against
scikit-learn Ridge (weights agree to 1e-13), against the closed-form normal
equation, and against published normal quantiles. The Python examples were run
end to end and their printed outputs are shown on the Python lab page.

Verification.  [Describe what you re-derived, re-ran or changed yourself.]

Original contributions.  [List your own work: choice of problem and data,
parameter choices, extensions you wrote, experiments you designed, interpretation.]

Sources.  See the references below. No confidential or personal data is used.</div></div>
      <div class="grid">
        <div class="card"><h3>References</h3><ol style="margin:0;padding-left:1.2em;font-size:.88rem">
          <li>Hyndman, R. J. and Athanasopoulos, G., <i>Forecasting: Principles and Practice</i>, 3rd ed., OTexts (otexts.com/fpp3).</li>
          <li>Hyndman, R. J. and Koehler, A. B. (2006). Another look at measures of forecast accuracy. <i>International Journal of Forecasting</i> 22(4).</li>
          <li>Holt, C. C. (1957, reprinted 2004) and Winters, P. R. (1960). Forecasting sales by exponentially weighted moving averages. <i>Management Science</i> 6(3).</li>
          <li>Hoerl, A. E. and Kennard, R. W. (1970). Ridge regression: biased estimation for nonorthogonal problems. <i>Technometrics</i> 12(1).</li>
          <li>Harris, F. W. (1913). How many parts to make at once. <i>Factory, The Magazine of Management</i> 10(2).</li>
          <li>Silver, E. A., Pyke, D. F. and Thomas, D. J., <i>Inventory and Production Management in Supply Chains</i>, 4th ed., CRC Press (2016).</li>
          <li>Pedregosa, F. et al. (2011). Scikit-learn: machine learning in Python. <i>Journal of Machine Learning Research</i> 12.</li>
          <li>Abramowitz, M. and Stegun, I. A., <i>Handbook of Mathematical Functions</i>, formula 7.1.26. Acklam, P. J., an algorithm for the inverse normal cumulative distribution function.</li></ol></div>
        <div class="card"><h3>Acknowledgements</h3>
          <p>Course instructor: Prof. Dr. Imran Javaid, Centre for Advanced Studies in Pure and Applied Mathematics (CASPAM), Bahauddin Zakariya University, Multan.</p>
          <p>Fonts: Inter, Space Grotesk and JetBrains Mono from Google Fonts (SIL Open Font License). Every chart and algorithm on this page is written in plain JavaScript with no charting or machine learning library. The Python lab uses NumPy, pandas, scikit-learn, SciPy and statsmodels.</p></div>
      </div>`;
  },
  update() {
    const row = (k, v) => `<tr><th>${k}</th><td class="wrapc">${isSet(v) ? v : `<span class="pill warn">${v || 'to be added'}</span>`}</td></tr>`;
    $('#a-prof').innerHTML = '<tbody>' + row('Name', PROFILE.name) + row('Roll number', PROFILE.roll) + row('Programme', PROFILE.program) + row('Website URL', PROFILE.website || 'to be added') + row('GitHub URL', PROFILE.github || 'to be added') + '</tbody>';
    const items = [['Name and roll number', isSet(PROFILE.name) && isSet(PROFILE.roll)], ['Website URL', isSet(PROFILE.website)], ['GitHub URL', isSet(PROFILE.github)], ['Short project description', true], ['Dataset references', true], ['AI-use declaration', false]];
    $('#a-sub').innerHTML = '<tbody>' + items.map(i => `<tr><td>${i[0]}</td><td>${i[1] ? '<span class="pill good">ready</span>' : '<span class="pill warn">to complete</span>'}</td></tr>`).join('') + '</tbody>';
    const ds = C.PRODUCTS.map(p => ({ p, d: C.generate(p.id, 730, 42) }));
    $('#a-data').innerHTML = '<thead><tr><th>Dataset</th><th class="n">Rows</th><th>Kind</th><th>Provenance</th><th>Licence</th><th></th></tr></thead><tbody>' +
      ds.map(({ p, d }) => `<tr><td class="wrapc"><b>${p.name}</b><br><span style="color:var(--muted)">${p.blurb}</span></td><td class="n">${d.N}</td><td>synthetic</td><td class="wrapc">Generated in this page with <code>generate('${p.id}', 730, 42)</code>. Daily demand = (${p.base} + ${p.trend}·t) × weekday factor × yearly season × promotion lift, plus noise. About 1% of days are blanked and 1% spiked on purpose.</td><td class="wrapc">No personal data. Free to reuse.</td><td><button class="btn ghost" data-ds="${p.id}">Copy as CSV</button></td></tr>`).join('') + '</tbody>';
    $$('#a-data button[data-ds]').forEach(b => {
      b.onclick = () => {
        const d = C.generate(b.dataset.ds, 730, 42);
        let s = 'date,units\n'; for (let i = 0; i < d.N; i++) s += C.isoDate(d.startMs + i * C.DAY) + ',' + (isFinite(d.raw[i]) ? d.raw[i] : '') + '\n';
        const box = $('#a-csv'), ta = $('#a-csv-t'); box.hidden = false; ta.value = s; ta.focus(); ta.select();
        copyText(s, b, ta);
      };
    });
  }
};

TABS.python = {
  build() {
    $('#tab-python').innerHTML = `
      <div class="head"><span class="lab">Python and scikit-learn laboratory</span><h2>Ten runnable examples</h2>
        <p>The same pipeline as this website, written with standard Python libraries. Run them in order in one notebook, because later steps reuse earlier variables. Each output below is what the code printed when it was run on the demo file.</p></div>
      <div class="card"><h3>Before you run them</h3>
        <p>Install the libraries once: <code>pip install numpy pandas scikit-learn scipy statsmodels</code>. Get the demo data from the About tab (Copy as CSV, Bottled water) and save it as <code>water_sales.csv</code> next to your notebook.</p></div>
      <div id="py-list"></div>`;
    $('#py-list').innerHTML = PYEX.map((e, i) => `
      <div class="card" style="margin-top:14px"><div style="display:flex;gap:10px;align-items:baseline;flex-wrap:wrap;justify-content:space-between"><h3>${i + 1}. ${e.title}</h3><button class="btn ghost" data-py="${i}">Copy code</button></div>
        <p class="sub">${e.desc}</p><pre class="code" id="py-c${i}">${escHtml(e.code)}</pre>
        <details><summary>Output when run</summary><pre class="code" style="max-height:260px">${escHtml(e.out)}</pre></details></div>`).join('');
    $$('#py-list button[data-py]').forEach(b => { b.onclick = () => copyText(PYEX[b.dataset.py].code, b, $('#py-c' + b.dataset.py)); });
  },
  update() {}
};
