// Small hand-made SVG charts: a line chart (with hover crosshair) and a column chart (with hover per bar).
// Both come with a "Show as table" view so no number is only reachable by hovering.

const NS = 'http://www.w3.org/2000/svg';
const H = 210;

function el(name, attrs = {}, parent) {
  const n = document.createElementNS(NS, name);
  for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, v);
  if (parent) parent.appendChild(n);
  return n;
}

function niceTicks(min, max, count = 4) {
  if (min === max) { min -= 1; max += 1; }
  const raw = (max - min) / count;
  const mag = Math.pow(10, Math.floor(Math.log10(raw)));
  const step = [1, 2, 2.5, 5, 10].map(m => m * mag).find(s => s >= raw) || 10 * mag;
  const lo = Math.floor(min / step) * step;
  const hi = Math.ceil(max / step) * step;
  const ticks = [];
  for (let v = lo; v <= hi + step / 2; v += step) ticks.push(Math.round(v * 1000) / 1000);
  return ticks;
}

export function compact(n) {
  const a = Math.abs(n);
  if (a >= 1e6) return (n / 1e6).toFixed(a >= 1e7 ? 0 : 1).replace(/\.0$/, '') + 'M';
  if (a >= 1e4) return (n / 1e3).toFixed(a >= 1e5 ? 0 : 1).replace(/\.0$/, '') + 'K';
  return Math.round(n).toLocaleString();
}

function makeTip(host) {
  const tip = document.createElement('div');
  tip.className = 'chart-tip';
  tip.hidden = true;
  const v = document.createElement('div'); v.className = 'v';
  const k = document.createElement('div'); k.className = 'k';
  tip.append(v, k);
  host.appendChild(tip);
  return {
    show(x, y, value, key) { v.textContent = value; k.textContent = key; tip.style.left = x + 'px'; tip.style.top = y + 'px'; tip.hidden = false; },
    hide() { tip.hidden = true; },
  };
}

function tableView(host, headers, rows) {
  const d = document.createElement('details');
  d.className = 'table-view';
  const s = document.createElement('summary'); s.textContent = 'Show as table';
  const t = document.createElement('table');
  const hr = t.insertRow();
  headers.forEach(h => { const th = document.createElement('th'); th.textContent = h; hr.appendChild(th); });
  rows.slice().reverse().forEach(r => { const tr = t.insertRow(); r.forEach(c => { tr.insertCell().textContent = c; }); });
  d.append(s, t);
  host.appendChild(d);
}

/**
 * Line chart over time.
 * points: [{ x: timestamp, y: number }] sorted by x. fmt(y) formats values, dateFmt(x) formats dates.
 */
export function lineChart(host, points, { fmt = v => String(v), dateFmt, name = 'Value', ariaLabel = '' } = {}) {
  host.innerHTML = '';
  host.classList.add('chart');
  const W = Math.max(280, host.clientWidth || 320);
  const m = { l: 44, r: 56, t: 14, b: 26 };
  const pw = W - m.l - m.r, ph = H - m.t - m.b;
  const ys = points.map(p => p.y);
  const ticks = niceTicks(Math.min(...ys), Math.max(...ys));
  const y0 = ticks[0], y1 = ticks[ticks.length - 1];
  const x0 = points[0].x, x1 = points[points.length - 1].x;
  const sx = x => m.l + (x1 === x0 ? pw / 2 : ((x - x0) / (x1 - x0)) * pw);
  const sy = y => m.t + ph - ((y - y0) / (y1 - y0 || 1)) * ph;

  const svg = el('svg', { viewBox: `0 0 ${W} ${H}`, role: 'img', 'aria-label': ariaLabel, tabindex: 0 });
  const grid = el('g', { class: 'grid' }, svg);
  ticks.forEach((t, i) => {
    if (i > 0) el('line', { x1: m.l, x2: m.l + pw, y1: sy(t), y2: sy(t) }, grid);
    el('text', { x: m.l - 8, y: sy(t) + 4, 'text-anchor': 'end', class: 'tick' }, svg).textContent = compact(t);
  });
  el('line', { x1: m.l, x2: m.l + pw, y1: m.t + ph, y2: m.t + ph, class: 'baseline' }, svg);

  // A few date labels along the bottom.
  const nX = Math.min(points.length, W < 420 ? 3 : 5);
  const seen = new Set();
  for (let i = 0; i < nX; i++) {
    const p = points[Math.round((i * (points.length - 1)) / Math.max(1, nX - 1))];
    if (seen.has(p.x)) continue; seen.add(p.x);
    const anchor = i === 0 ? 'start' : i === nX - 1 ? 'end' : 'middle';
    el('text', { x: sx(p.x), y: H - 6, 'text-anchor': points.length === 1 ? 'middle' : anchor, class: 'tick' }, svg).textContent = dateFmt(p.x);
  }

  const d = points.map((p, i) => `${i ? 'L' : 'M'}${sx(p.x).toFixed(1)},${sy(p.y).toFixed(1)}`).join('');
  if (points.length > 1) {
    el('path', { d: `${d}L${sx(x1)},${m.t + ph}L${sx(x0)},${m.t + ph}Z`, class: 'series-area' }, svg);
    el('path', { d, class: 'series-line' }, svg);
  }
  const last = points[points.length - 1];
  el('circle', { cx: sx(last.x), cy: sy(last.y), r: 4, class: 'dot' }, svg);
  el('text', { x: sx(last.x) + 8, y: sy(last.y) + 4, class: 'end-label' }, svg).textContent = fmt(last.y);

  // Hover / touch / keyboard crosshair.
  const cross = el('line', { y1: m.t, y2: m.t + ph, class: 'crosshair', visibility: 'hidden' }, svg);
  const hot = el('circle', { r: 4, class: 'dot', visibility: 'hidden' }, svg);
  host.appendChild(svg);
  const tip = makeTip(host);
  let idx = -1;
  const showAt = i => {
    idx = i;
    const p = points[i];
    const scale = svg.getBoundingClientRect().width / W || 1;
    cross.setAttribute('x1', sx(p.x)); cross.setAttribute('x2', sx(p.x)); cross.setAttribute('visibility', 'visible');
    hot.setAttribute('cx', sx(p.x)); hot.setAttribute('cy', sy(p.y)); hot.setAttribute('visibility', 'visible');
    tip.show(sx(p.x) * scale, sy(p.y) * scale, fmt(p.y), `${name} · ${dateFmt(p.x)}`);
  };
  const hide = () => { idx = -1; cross.setAttribute('visibility', 'hidden'); hot.setAttribute('visibility', 'hidden'); tip.hide(); };
  svg.addEventListener('pointermove', ev => {
    const r = svg.getBoundingClientRect();
    const x = ((ev.clientX - r.left) / r.width) * W;
    let best = 0;
    points.forEach((p, i) => { if (Math.abs(sx(p.x) - x) < Math.abs(sx(points[best].x) - x)) best = i; });
    showAt(best);
  });
  svg.addEventListener('pointerleave', hide);
  svg.addEventListener('blur', hide);
  svg.addEventListener('keydown', ev => {
    if (ev.key === 'ArrowRight') { showAt(Math.min(points.length - 1, idx + 1)); ev.preventDefault(); }
    if (ev.key === 'ArrowLeft') { showAt(Math.max(0, idx < 0 ? points.length - 1 : idx - 1)); ev.preventDefault(); }
    if (ev.key === 'Escape') hide();
  });

  tableView(host, ['Date', name], points.map(p => [dateFmt(p.x), fmt(p.y)]));
}

/**
 * Column chart. bars: [{ label, value, key }] (key = longer label for the tooltip).
 */
export function barChart(host, bars, { fmt = v => String(v), name = 'Value', ariaLabel = '' } = {}) {
  host.innerHTML = '';
  host.classList.add('chart');
  const W = Math.max(280, host.clientWidth || 320);
  const m = { l: 44, r: 8, t: 22, b: 26 };
  const pw = W - m.l - m.r, ph = H - m.t - m.b;
  const ticks = niceTicks(0, Math.max(1, ...bars.map(b => b.value)));
  const top = ticks[ticks.length - 1];
  const sy = v => m.t + ph - (v / top) * ph;
  const band = pw / bars.length;
  const bw = Math.min(24, band * 0.6);

  const svg = el('svg', { viewBox: `0 0 ${W} ${H}`, role: 'img', 'aria-label': ariaLabel });
  const grid = el('g', { class: 'grid' }, svg);
  ticks.forEach((t, i) => {
    if (i > 0) el('line', { x1: m.l, x2: m.l + pw, y1: sy(t), y2: sy(t) }, grid);
    el('text', { x: m.l - 8, y: sy(t) + 4, 'text-anchor': 'end', class: 'tick' }, svg).textContent = compact(t);
  });
  host.appendChild(svg);
  const tip = makeTip(host);

  bars.forEach((b, i) => {
    const cx = m.l + band * i + band / 2;
    const x = cx - bw / 2, y = sy(b.value), base = m.t + ph;
    const r = Math.min(4, (base - y) / 2);
    if (b.value > 0) {
      // Rounded at the top (the data end), square at the baseline.
      const d = `M${x},${base}V${y + r}Q${x},${y} ${x + r},${y}H${x + bw - r}Q${x + bw},${y} ${x + bw},${y + r}V${base}Z`;
      b.node = el('path', { d, class: 'bar' }, svg);
    }
    if (bars.length <= 8 || i % 2 === (bars.length - 1) % 2) {
      el('text', { x: cx, y: H - 6, 'text-anchor': 'middle', class: 'tick' }, svg).textContent = b.label;
    }
    // The hit area is the whole column slot, bigger than the bar itself.
    const hit = el('rect', { x: m.l + band * i, y: m.t, width: band, height: ph, fill: 'transparent', tabindex: 0,
      'aria-label': `${b.key}: ${fmt(b.value)}` }, svg);
    const scale = () => svg.getBoundingClientRect().width / W || 1;
    const on = () => { b.node?.classList.add('hover'); tip.show(cx * scale(), Math.min(y, base - 4) * scale(), fmt(b.value), b.key); };
    const off = () => { b.node?.classList.remove('hover'); tip.hide(); };
    hit.addEventListener('pointerenter', on); hit.addEventListener('pointerleave', off);
    hit.addEventListener('focus', on); hit.addEventListener('blur', off);
  });
  el('line', { x1: m.l, x2: m.l + pw, y1: m.t + ph, y2: m.t + ph, class: 'baseline' }, svg);

  // Label only the most recent column, the rest live in the axis, tooltip and table.
  const lastBar = bars[bars.length - 1];
  if (lastBar.value > 0) {
    el('text', { x: m.l + band * (bars.length - 1) + band / 2, y: sy(lastBar.value) - 6, 'text-anchor': 'middle', class: 'end-label' }, svg)
      .textContent = compact(lastBar.value);
  }

  tableView(host, ['Period', name], bars.map(b => [b.key, fmt(b.value)]));
}
