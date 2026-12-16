/* ============================================================
   main.js - page shell, routing, theme, product selector
   ============================================================ */
const TAB_LIST = [
  ['overview', 'Overview'], ['data', 'Data'], ['regression', 'Regression lab'], ['smoothing', 'Smoothing lab'],
  ['evaluate', 'Evaluate'], ['replenish', 'Replenish'], ['whatif', 'What-if'], ['math', 'Math'], ['python', 'Python lab'], ['viva', 'Viva notes'], ['coverage', 'Coverage'], ['about', 'About']
];

function refreshProductSelect() {
  const opts = C.PRODUCTS.map(p => `<option value="${p.id}">${p.name}</option>`);
  if (UPLOAD) opts.push('<option value="upload">Uploaded series</option>');
  $('#g-prod').innerHTML = opts.join('');
  $('#g-prod').value = S.product;
}

function show(name) {
  if (!TABS[name]) name = 'overview';
  activeTab = name;
  TAB_LIST.forEach(([k]) => { const s = $('#tab-' + k); if (s) s.hidden = k !== name; });
  $$('.rail a').forEach(a => { if (a.dataset.k === name) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); });
  refreshActive();
  REG.forEach(h => { if (h.clientWidth) draw(h); });
  window.scrollTo(0, 0);
}

function applyTheme(t) {
  const r = document.documentElement;
  if (t === 'light' || t === 'dark') r.setAttribute('data-theme', t); else r.removeAttribute('data-theme');
  $('#g-theme').textContent = t === 'light' ? 'Light' : t === 'dark' ? 'Dark' : 'Auto';
  REG.forEach(h => { if (h.clientWidth) draw(h); });
}

(function init() {
  $('#app').innerHTML = `
    <header class="top"><div class="wrap"><div class="inner">
      <div class="top-row">
        <div class="brand"><b>Demand and replenishment lab</b><span>MATH 461 · Fundamentals of Machine Learning · BS Mathematics, Semester VII</span></div>
        <div class="gctl">
          <label>Product <select id="g-prod" aria-label="Product"></select></label>
          <label>Held-out days <input type="range" id="g-H" min="30" max="120" step="10" value="${S.H}" style="width:100px;accent-color:var(--accent)"><output id="g-H-o" class="mono"></output></label>
          <button class="theme" id="g-theme" type="button" aria-label="Colour theme">Auto</button>
        </div>
      </div>
      <nav class="rail" aria-label="Sections">${TAB_LIST.map(([k, l]) => `<a href="#${k}" data-k="${k}">${l}</a>`).join('')}</nav>
    </div></div></header>
    <main class="wrap"><div class="inner">${TAB_LIST.map(([k]) => `<section class="tab" id="tab-${k}" hidden></section>`).join('')}</div></main>`;
  refreshProductSelect();
  $('#g-prod').addEventListener('change', e => { S.product = e.target.value; GDS.s = 1000; invalidate(); });
  const ho = () => { $('#g-H-o').textContent = S.H; };
  ho();
  $('#g-H').addEventListener('input', e => { S.H = Number(e.target.value); ho(); GDS.s = 1000; invalidate(); });
  let theme = 'auto';
  try { theme = localStorage.getItem('lab-theme') || 'auto'; } catch (e) { /* storage unavailable */ }
  applyTheme(theme);
  $('#g-theme').addEventListener('click', () => {
    theme = theme === 'auto' ? 'light' : theme === 'light' ? 'dark' : 'auto'; applyTheme(theme);
    try { localStorage.setItem('lab-theme', theme); } catch (e) { /* ignore */ }
  });
  const route = () => show((location.hash || '#overview').slice(1));
  window.addEventListener('hashchange', route);
  route();
})();
