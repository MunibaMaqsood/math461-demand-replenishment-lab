/* ============================================================
   charts.js - tiny SVG chart engine (lines, bands, bars, points, ranges, reference lines)
   Colours come from CSS variables so both themes work.
   ============================================================ */
const $ = (s, r) => (r || document).querySelector(s);
const $$ = (s, r) => Array.from((r || document).querySelectorAll(s));
const fmt = (v, d) => (v === undefined || v === null || !isFinite(v)) ? '–' : Number(v).toLocaleString('en-US', { minimumFractionDigits: d || 0, maximumFractionDigits: d === undefined ? 0 : d });
const fmtK = v => Math.abs(v) >= 10000 ? (v / 1000).toFixed(0) + 'k' : Math.abs(v) >= 1000 ? (v / 1000).toFixed(1).replace(/\.0$/, '') + 'k' : (Math.abs(v) < 10 && v % 1 ? v.toFixed(1) : String(Math.round(v * 100) / 100));
const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const REG = [];                                    // every chart host, so a resize can redraw them

function niceTicks(lo, hi, n) {
  const span = hi - lo || 1, step0 = span / (n || 5), mag = Math.pow(10, Math.floor(Math.log10(step0))), e = step0 / mag;
  const step = (e >= 5 ? 10 : e >= 2 ? 5 : e >= 1 ? 2 : 1) * mag, out = [];
  for (let v = Math.ceil(lo / step - 1e-9) * step; v <= hi + 1e-9; v += step) out.push(Math.round(v / step) * step);
  return out;
}
/* x axis for day indexes: ticks on the 1st of a month */
function dateTicks(startMs, i0, i1, maxTicks) {
  const out = [], span = i1 - i0;
  const dates = [];
  for (let i = Math.max(0, Math.floor(i0)); i <= i1; i++) {
    const d = new Date(startMs + i * 864e5);
    if (d.getUTCDate() === 1) dates.push({ i, d });
  }
  const every = Math.max(1, Math.ceil(dates.length / (maxTicks || 8)));
  dates.forEach((o, k) => { if (k % every === 0) out.push({ v: o.i, label: MON[o.d.getUTCMonth()] + (span > 200 ? " '" + String(o.d.getUTCFullYear()).slice(2) : '') }); });
  if (out.length < 2) {                                // short range: label every 7th day
    out.length = 0;
    for (let i = Math.ceil(i0); i <= i1; i += Math.max(1, Math.round(span / (maxTicks || 6)))) {
      const d = new Date(startMs + i * 864e5); out.push({ v: i, label: d.getUTCDate() + ' ' + MON[d.getUTCMonth()] });
    }
  }
  return out;
}

function chart(host, o) {
  host._o = o;
  if (!host._init) {
    host._init = true; host._hidden = host._hidden || new Set();
    host.classList.add('chart');
    host.innerHTML = '<div class="legend"></div><div class="plot" style="position:relative"></div>';
    REG.push(host);
  }
  draw(host);
}

function draw(host) {
  const o = host._o, plot = $('.plot', host), W = host.clientWidth;
  if (!o || !W) return;
  const H = o.h || 250, m = Object.assign({ l: 48, r: 12, t: 10, b: 26 }, o.m || {});
  if (o.y && o.y.title) m.t += 12;
  const iw = W - m.l - m.r, ih = H - m.t - m.b;
  const layers = o.layers.filter(L => !(L.key && host._hidden.has(L.key)));
  /* domains */
  let x0 = o.x.min, x1 = o.x.max, y0 = o.y.min, y1 = o.y.max;
  if (y0 === undefined || y1 === undefined) {
    let lo = Infinity, hi = -Infinity;
    for (const L of layers) {
      if (L.type === 'line' || L.type === 'pts' || L.type === 'bars') for (const v of L.ys) if (isFinite(v)) { lo = Math.min(lo, v); hi = Math.max(hi, v); }
      if (L.type === 'band') for (let i = 0; i < L.lo.length; i++) { if (isFinite(L.lo[i])) lo = Math.min(lo, L.lo[i]); if (isFinite(L.hi[i])) hi = Math.max(hi, L.hi[i]); }
      if (L.type === 'range') for (let i = 0; i < L.lo.length; i++) { lo = Math.min(lo, L.lo[i]); hi = Math.max(hi, L.hi[i]); }
      if (L.type === 'hline') { lo = Math.min(lo, L.y); hi = Math.max(hi, L.y); }
    }
    if (!isFinite(lo)) { lo = 0; hi = 1; }
    if (o.y.zero !== false) lo = Math.min(lo, 0);
    const pad = (hi - lo) * 0.06 || 1;
    if (y0 === undefined) y0 = o.y.zero !== false && lo >= 0 ? 0 : lo - pad;
    if (y1 === undefined) y1 = hi + pad;
  }
  const sx = v => m.l + (v - x0) / (x1 - x0 || 1) * iw, sy = v => m.t + ih - (v - y0) / (y1 - y0 || 1) * ih;
  const yt = o.y.ticks || niceTicks(y0, y1, Math.max(2, Math.round(ih / 42)));
  const xt = (o.x.ticks || niceTicks(x0, x1, 6)).map(t => typeof t === 'object' ? t : { v: t, label: o.x.fmt ? o.x.fmt(t) : String(t) });
  const yf = o.y.fmt || fmtK;
  let s = `<svg viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="${(o.label || '').replace(/"/g, '')}">`;
  for (const t of yt) s += `<line class="grid-l" x1="${m.l}" x2="${W - m.r}" y1="${sy(t)}" y2="${sy(t)}"/><text x="${m.l - 6}" y="${sy(t) + 3}" text-anchor="end">${yf(t)}</text>`;
  s += `<line class="axis-l" x1="${m.l}" x2="${W - m.r}" y1="${m.t + ih}" y2="${m.t + ih}"/>`;
  for (const t of xt) if (t.v >= x0 - 1e-9 && t.v <= x1 + 1e-9) s += `<text x="${sx(t.v)}" y="${H - 8}" text-anchor="middle">${t.label}</text>`;
  if (o.y.title) s += `<text class="ttl" x="${m.l}" y="${m.t - 10}">${o.y.title}</text>`;
  if (o.x.title) s += `<text x="${W - m.r}" y="${H - 8}" text-anchor="end" style="opacity:.0"></text>`;
  /* layers, drawn in order */
  for (const L of layers) {
    const col = L.color || 'var(--accent)';
    if (L.type === 'vspan') {
      s += `<rect x="${sx(L.x0)}" y="${m.t}" width="${Math.max(0, sx(L.x1) - sx(L.x0))}" height="${ih}" fill="var(--accent)" opacity="${L.opacity || 0.07}"/>`;
      if (L.label) s += `<text x="${sx(L.x0) + 5}" y="${m.t + 11}">${L.label}</text>`;
    } else if (L.type === 'band') {
      let d = '', started = false;
      for (let i = 0; i < L.xs.length; i++) { if (!isFinite(L.hi[i])) continue; d += (started ? 'L' : 'M') + sx(L.xs[i]).toFixed(1) + ' ' + sy(L.hi[i]).toFixed(1); started = true; }
      for (let i = L.xs.length - 1; i >= 0; i--) { if (!isFinite(L.lo[i])) continue; d += 'L' + sx(L.xs[i]).toFixed(1) + ' ' + sy(L.lo[i]).toFixed(1); }
      s += `<path d="${d}Z" fill="${col}" opacity="${L.opacity || 0.16}"/>`;
    } else if (L.type === 'line') {
      let d = '', pen = false;
      for (let i = 0; i < L.xs.length; i++) {
        const v = L.ys[i];
        if (!isFinite(v)) { pen = false; continue; }
        d += (pen ? 'L' : 'M') + sx(L.xs[i]).toFixed(1) + ' ' + sy(v).toFixed(1); pen = true;
      }
      s += `<path d="${d}" fill="none" stroke="${col}" stroke-width="${L.w || 1.8}" ${L.dash ? `stroke-dasharray="${L.dash}"` : ''} ${L.op ? `opacity="${L.op}"` : ''} stroke-linejoin="round" stroke-linecap="round"/>`;
    } else if (L.type === 'pts') {
      for (let i = 0; i < L.xs.length; i++) {
        if (!isFinite(L.ys[i])) continue;
        const cx = sx(L.xs[i]), cy = sy(L.ys[i]), r = L.r || 3.5;
        if (L.shape === 'x') s += `<path d="M${cx - r} ${cy - r}L${cx + r} ${cy + r}M${cx - r} ${cy + r}L${cx + r} ${cy - r}" stroke="${col}" stroke-width="1.8" fill="none"/>`;
        else if (L.shape === 'tick') s += `<line x1="${cx}" x2="${cx}" y1="${m.t + ih - 8}" y2="${m.t + ih}" stroke="${col}" stroke-width="1.6"/>`;
        else s += `<circle cx="${cx}" cy="${cy}" r="${r}" fill="${col}" stroke="var(--surface)" stroke-width="1.5"/>`;
      }
    } else if (L.type === 'bars') {
      const w = Math.max(1, (L.wx !== undefined ? Math.abs(sx(x0 + L.wx) - sx(x0)) : (L.w || 12)) - (L.gap === undefined ? 2 : L.gap));
      for (let i = 0; i < L.xs.length; i++) {
        const v = L.ys[i]; if (!isFinite(v)) continue;
        const top = sy(Math.max(v, 0)), bot = sy(Math.min(v, 0)), c = L.colors ? L.colors[i] : col;
        s += `<rect x="${sx(L.xs[i]) - w / 2}" y="${top}" width="${w}" height="${Math.max(0.5, bot - top)}" rx="${Math.min(3, w / 3)}" fill="${c}"/>`;
        if (L.labels) s += `<text x="${sx(L.xs[i])}" y="${top - 4}" text-anchor="middle" style="fill:var(--ink)">${L.labels[i]}</text>`;
      }
    } else if (L.type === 'range') {
      const w = L.w || 14;
      for (let i = 0; i < L.xs.length; i++) {
        const cx = sx(L.xs[i]), c = L.colors ? L.colors[i] : col;
        s += `<rect x="${cx - w / 2}" y="${sy(L.hi[i])}" width="${w}" height="${Math.max(2, sy(L.lo[i]) - sy(L.hi[i]))}" rx="3" fill="${c}" opacity=".28"/>`;
        s += `<line x1="${cx - w / 2}" x2="${cx + w / 2}" y1="${sy(L.mid[i])}" y2="${sy(L.mid[i])}" stroke="${c}" stroke-width="2.4"/>`;
        s += `<circle cx="${cx}" cy="${sy(L.mean[i])}" r="3.6" fill="var(--surface)" stroke="${c}" stroke-width="2"/>`;
      }
    } else if (L.type === 'vline') {
      s += `<line x1="${sx(L.x)}" x2="${sx(L.x)}" y1="${m.t}" y2="${m.t + ih}" stroke="${col}" stroke-width="1.2" stroke-dasharray="${L.dash || '4 3'}"/>`;
      if (L.label) s += `<text x="${sx(L.x) + 4}" y="${m.t + 22}" style="fill:${col}">${L.label}</text>`;
    } else if (L.type === 'hline') {
      s += `<line x1="${m.l}" x2="${W - m.r}" y1="${sy(L.y)}" y2="${sy(L.y)}" stroke="${col}" stroke-width="1.3" stroke-dasharray="${L.dash || '5 4'}"/>`;
      if (L.label) s += `<text x="${W - m.r - 2}" y="${sy(L.y) - 5}" text-anchor="end" style="fill:${col}">${L.label}</text>`;
    }
  }
  s += `<line class="xh" y1="${m.t}" y2="${m.t + ih}" style="display:none"/></svg><div class="tip" style="display:none"></div>`;
  plot.innerHTML = s;
  /* legend */
  const lg = $('.legend', host);
  lg.innerHTML = o.legend === false ? '' : o.layers.filter(L => L.name).map(L =>
    `<button type="button" data-k="${L.key || ''}" ${L.key ? `aria-pressed="${!host._hidden.has(L.key)}"` : 'style="cursor:default"'}><i style="background:${L.color || 'var(--accent)'};${L.dash ? 'height:0;border-top:2px dashed ' + (L.color || 'var(--accent)') + ';background:none' : ''}"></i>${L.name}</button>`).join('');
  $$('button[data-k]', lg).forEach(b => { if (b.dataset.k) b.onclick = () => { const k = b.dataset.k; host._hidden.has(k) ? host._hidden.delete(k) : host._hidden.add(k); draw(host); }; });
  /* hover */
  if (o.tip) {
    const svg = $('svg', plot), tip = $('.tip', plot), xh = $('.xh', plot);
    plot.onpointermove = e => {
      const r = svg.getBoundingClientRect(), px = (e.clientX - r.left) * (W / r.width);
      if (px < m.l || px > W - m.r) { plot.onpointerleave(); return; }
      let xv = x0 + (px - m.l) / iw * (x1 - x0);
      if (o.snap !== false) xv = Math.round(xv);
      const html = o.tip(xv);
      if (!html) { plot.onpointerleave(); return; }
      tip.innerHTML = html; tip.style.display = 'block';
      const tx = sx(xv), tw = tip.offsetWidth;
      tip.style.left = Math.max(0, Math.min(W - tw, tx + 12 > W - tw ? tx - tw - 12 : tx + 12)) + 'px'; tip.style.top = (m.t + 4) + 'px';
      xh.setAttribute('x1', tx); xh.setAttribute('x2', tx); xh.style.display = '';
    };
    plot.onpointerleave = () => { tip.style.display = 'none'; xh.style.display = 'none'; };
  }
}
let _rz; window.addEventListener('resize', () => { cancelAnimationFrame(_rz); _rz = requestAnimationFrame(() => REG.forEach(draw)); });
const tipRows = rows => rows.filter(r => r).map(r => `<div class="r"><span>${r[0]}</span><b>${r[1]}</b></div>`).join('');
